import express from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { storeQuery, store } from '../db/memoryStore.js';
import { classifyTicket, detectLanguage, processEmailToTicket } from '../ai/aiService.js';

const router = express.Router();

// GET /api/tickets
router.get('/', authenticate, async (req, res) => {
  try {
    const { status, priority, search, page = 1, limit = 50 } = req.query;
    const filters = {};
    if (status && status !== 'all') filters.status = status;
    if (priority) filters.priority = priority;

    let tickets = storeQuery.getTickets(req.user.company_id, filters);

    // Agents only see tickets assigned to them (or accepted/in_progress)
    if (req.user.role === 'agent') {
      tickets = tickets.filter(t =>
        t.assigned_to === req.user.id ||
        ['assigned','accepted','in_progress','waiting_for_info'].includes(t.status) && t.assigned_to === req.user.id
      );
    }

    if (search) {
      const q = search.toLowerCase();
      tickets = tickets.filter(t =>
        t.subject?.toLowerCase().includes(q) ||
        t.customer_name?.toLowerCase().includes(q) ||
        t.customer_email?.toLowerCase().includes(q)
      );
    }

    const total = tickets.length;
    const start = (parseInt(page) - 1) * parseInt(limit);
    const paginated = tickets.slice(start, start + parseInt(limit));

    // Enrich with assigned user names
    const enriched = paginated.map(t => ({
      ...t,
      assigned_to_name: t.assigned_to ? storeQuery.findUserById(t.assigned_to)?.full_name : null,
      ai_suggested_agent_name: t.ai_suggested_agent ? storeQuery.findUserById(t.ai_suggested_agent)?.full_name : null
    }));

    res.json({ tickets: enriched, pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / parseInt(limit)) } });
  } catch (err) {
    console.error('GET /tickets error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// GET /api/tickets/:id
router.get('/:id', authenticate, async (req, res) => {
  try {
    const ticket = storeQuery.getTicketById(req.params.id, req.user.company_id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const messages = storeQuery.getTicketMessages(ticket.id);
    if (messages.length === 0 && ticket._first_message) {
      messages.push(storeQuery.addMessage({ ticket_id: ticket.id, sender_type: 'customer', sender_name: ticket.customer_name, content: ticket._first_message }));
    }
    // Seed agent reply for demo ticket in pending_admin_review
    if (ticket._agent_reply && messages.length === 1) {
      messages.push(storeQuery.addMessage({ ticket_id: ticket.id, sender_type: 'agent', sender_id: ticket.assigned_to, sender_name: storeQuery.findUserById(ticket.assigned_to)?.full_name || 'Agent', content: ticket._agent_reply, ai_generated: true }));
    }

    const enriched = {
      ...ticket,
      assigned_to_name: ticket.assigned_to ? storeQuery.findUserById(ticket.assigned_to)?.full_name : null,
      ai_suggested_agent_name: ticket.ai_suggested_agent ? storeQuery.findUserById(ticket.ai_suggested_agent)?.full_name : null
    };
    res.json({ ticket: enriched, messages });
  } catch (err) {
    console.error('GET /tickets/:id error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/tickets — manual creation (admin only)
router.post('/', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { subject, customer_name, customer_email, customer_phone, channel = 'manual', content } = req.body;
    if (!subject || !customer_name) return res.status(400).json({ error: 'subject and customer_name required' });

    const language = await detectLanguage(content || subject);
    const cls = await classifyTicket(content || subject);

    const ticket = storeQuery.createTicket({
      company_id: req.user.company_id, subject, customer_name, customer_email,
      customer_phone, channel, priority: cls.priority, category: cls.category,
      language, sentiment: cls.sentiment, status: 'pending_admin_approval',
      ai_summary: content ? content.slice(0, 200) : null,
      ai_confidence: 0.7, _first_message: content || subject
    });
    if (content) storeQuery.addMessage({ ticket_id: ticket.id, sender_type: 'customer', sender_name: customer_name, content });
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'ticket_created', entity_id: ticket.id, details: `Manual ticket created by ${req.user.full_name}` });
    res.status(201).json({ ticket });
  } catch (err) {
    console.error('POST /tickets error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/tickets/process-email — AI intake from email
router.post('/process-email', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { email_id } = req.body;
    const email = store.email_queue.find(e => e.id === email_id);
    if (!email) return res.status(404).json({ error: 'Email not found in queue' });

    // Mark as processing
    email.processing = true;
    const result = await processEmailToTicket(email.body, email.subject, email.from_name);
    const language = result.language || await detectLanguage(email.body);

    const ticket = storeQuery.createTicket({
      company_id: req.user.company_id,
      subject: result.subject,
      customer_name: email.from_name,
      customer_email: email.from_email,
      channel: 'email',
      status: 'pending_admin_approval',
      priority: result.priority,
      category: result.category,
      language,
      sentiment: result.sentiment,
      ai_summary: result.ai_summary,
      ai_confidence: result.ai_confidence,
      ai_suggested_priority: result.priority,
      _first_message: email.body,
      metadata: { key_facts: result.key_facts, missing_info: result.missing_info, source_email_id: email.id }
    });
    storeQuery.addMessage({ ticket_id: ticket.id, sender_type: 'customer', sender_name: email.from_name, content: email.body });
    email.processed = true;
    email.ticket_id = ticket.id;
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'email_processed', entity_id: ticket.id, details: `Email from ${email.from_email} processed by AI` });
    res.json({ ticket, ai_result: result });
  } catch (err) {
    console.error('Process email error:', err);
    res.status(500).json({ error: 'Failed to process email' });
  }
});

// PATCH /api/tickets/:id
router.patch('/:id', authenticate, async (req, res) => {
  try {
    const ticket = storeQuery.getTicketById(req.params.id, req.user.company_id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    const { status, priority, assigned_to, category, tags, subject, ai_summary } = req.body;
    const updates = {};
    if (status) {
      // Enforce role-based status transitions
      const agentAllowed = ['accepted','in_progress','pending_admin_review','waiting_for_info'];
      const adminAllowed = ['pending_admin_approval','assigned','resolved','closed','escalated','pending_admin_review'];
      if (req.user.role === 'agent' && !agentAllowed.includes(status)) {
        return res.status(403).json({ error: `Agents cannot set status to ${status}` });
      }
      updates.status = status;
      if (status === 'resolved') updates.resolved_at = new Date().toISOString();
      if (status === 'accepted') updates.accepted_at = new Date().toISOString();
      if (status === 'in_progress' && !ticket.first_response_at) updates.first_response_at = new Date().toISOString();
    }
    if (priority && req.user.role === 'admin') updates.priority = priority;
    if (assigned_to !== undefined && req.user.role === 'admin') updates.assigned_to = assigned_to;
    if (category) updates.category = category;
    if (tags) updates.tags = tags;
    if (subject && req.user.role === 'admin') updates.subject = subject;
    if (ai_summary && req.user.role === 'admin') updates.ai_summary = ai_summary;

    const updated = storeQuery.updateTicket(ticket.id, req.user.company_id, updates);
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'ticket_updated', entity_id: ticket.id, details: JSON.stringify(updates) });
    res.json({ ticket: updated });
  } catch (err) {
    console.error('PATCH /tickets/:id error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/tickets/:id/approve — Admin approves AI ticket → assigns to agent
router.post('/:id/approve', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { assigned_to, priority, subject, ai_summary } = req.body;
    const ticket = storeQuery.getTicketById(req.params.id, req.user.company_id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    if (!['pending_admin_approval','new_email'].includes(ticket.status)) {
      return res.status(400).json({ error: 'Ticket is not pending approval' });
    }
    const agentId = assigned_to || ticket.ai_suggested_agent;
    if (!agentId) return res.status(400).json({ error: 'Please assign an agent' });

    const updated = storeQuery.updateTicket(ticket.id, req.user.company_id, {
      status: 'assigned', assigned_to: agentId,
      priority: priority || ticket.priority,
      subject: subject || ticket.subject,
      ai_summary: ai_summary || ticket.ai_summary
    });
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'ticket_approved', entity_id: ticket.id, details: `Approved and assigned to ${agentId}` });
    res.json({ ticket: updated });
  } catch (err) {
    console.error('Approve error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/tickets/:id/reject — Admin rejects
router.post('/:id/reject', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { reason } = req.body;
    const ticket = storeQuery.getTicketById(req.params.id, req.user.company_id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    const updated = storeQuery.updateTicket(ticket.id, req.user.company_id, { status: 'closed', metadata: { ...ticket.metadata, rejection_reason: reason } });
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'ticket_rejected', entity_id: ticket.id, details: reason });
    res.json({ ticket: updated });
  } catch (err) {
    res.status(500).json({ error: 'Server error' });
  }
});

// POST /api/tickets/:id/accept — Agent accepts ticket
router.post('/:id/accept', authenticate, requireRole('agent'), async (req, res) => {
  try {
    const ticket = storeQuery.getTicketById(req.params.id, req.user.company_id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    if (ticket.assigned_to !== req.user.id) return res.status(403).json({ error: 'This ticket is not assigned to you' });
    if (ticket.status !== 'assigned') return res.status(400).json({ error: 'Ticket must be in "assigned" status to accept' });
    const updated = storeQuery.updateTicket(ticket.id, req.user.company_id, { status: 'accepted', accepted_at: new Date().toISOString() });
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'ticket_accepted', entity_id: ticket.id });
    res.json({ ticket: updated });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

// POST /api/tickets/:id/agent-reject — Agent rejects (sends back to admin)
router.post('/:id/agent-reject', authenticate, requireRole('agent'), async (req, res) => {
  try {
    const { reason } = req.body;
    const ticket = storeQuery.getTicketById(req.params.id, req.user.company_id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    const updated = storeQuery.updateTicket(ticket.id, req.user.company_id, {
      status: 'pending_admin_approval', assigned_to: null,
      metadata: { ...ticket.metadata, agent_rejection_reason: reason, rejected_by: req.user.id }
    });
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'ticket_agent_rejected', entity_id: ticket.id, details: reason });
    res.json({ ticket: updated });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

// POST /api/tickets/:id/submit-response — Agent submits → pending admin review
router.post('/:id/submit-response', authenticate, requireRole('agent'), async (req, res) => {
  try {
    const { content, ai_generated = false, ai_edited = false } = req.body;
    if (!content?.trim()) return res.status(400).json({ error: 'Response content required' });
    const ticket = storeQuery.getTicketById(req.params.id, req.user.company_id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    if (!['accepted','in_progress'].includes(ticket.status)) return res.status(400).json({ error: 'Ticket must be accepted/in_progress to submit response' });

    storeQuery.addMessage({ ticket_id: ticket.id, sender_type: 'agent', sender_id: req.user.id, sender_name: req.user.full_name, content: content.trim(), ai_generated, ai_edited });
    const updated = storeQuery.updateTicket(ticket.id, req.user.company_id, {
      status: 'pending_admin_review',
      first_response_at: ticket.first_response_at || new Date().toISOString()
    });
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'response_submitted', entity_id: ticket.id });
    res.json({ ticket: updated });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

// POST /api/tickets/:id/send-to-client — Admin approves response and sends
router.post('/:id/send-to-client', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { content, edited } = req.body;
    const ticket = storeQuery.getTicketById(req.params.id, req.user.company_id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });

    if (content?.trim()) {
      storeQuery.addMessage({ ticket_id: ticket.id, sender_type: 'agent', sender_id: req.user.id, sender_name: req.user.full_name + ' (Admin)', content: content.trim(), metadata: { sent_to_client: true, admin_edited: !!edited } });
    }
    const updated = storeQuery.updateTicket(ticket.id, req.user.company_id, { status: 'resolved', resolved_at: new Date().toISOString() });
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'response_sent_to_client', entity_id: ticket.id });
    res.json({ ticket: updated });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

// POST /api/tickets/:id/request-revision
router.post('/:id/request-revision', authenticate, requireRole('admin'), async (req, res) => {
  try {
    const { reason } = req.body;
    const ticket = storeQuery.getTicketById(req.params.id, req.user.company_id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    storeQuery.addMessage({ ticket_id: ticket.id, sender_type: 'system', sender_name: 'Admin', content: `⚠️ Révision demandée: ${reason || 'Veuillez revoir votre réponse.'}`, is_internal: true });
    const updated = storeQuery.updateTicket(ticket.id, req.user.company_id, { status: 'in_progress', metadata: { ...ticket.metadata, revision_reason: reason } });
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'revision_requested', entity_id: ticket.id, details: reason });
    res.json({ ticket: updated });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

// POST /api/tickets/:id/messages — internal note
router.post('/:id/messages', authenticate, async (req, res) => {
  try {
    const { content, is_internal = false } = req.body;
    if (!content?.trim()) return res.status(400).json({ error: 'Message content required' });
    const ticket = storeQuery.getTicketById(req.params.id, req.user.company_id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    const message = storeQuery.addMessage({ ticket_id: ticket.id, sender_type: req.user.role === 'admin' ? 'agent' : 'agent', sender_id: req.user.id, sender_name: req.user.full_name, content: content.trim(), is_internal });
    res.status(201).json({ message });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

// GET /api/tickets/email-queue
router.get('/meta/email-queue', authenticate, requireRole('admin'), async (req, res) => {
  const queue = store.email_queue.filter(e => !e.processed);
  res.json({ queue });
});

export default router;
