import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { storeQuery, store } from '../db/memoryStore.js';
import { generateReplySuggestion, classifyTicket, summarizeTicket } from '../ai/aiService.js';

const router = express.Router();

router.post('/suggest', authenticate, async (req, res) => {
  try {
    const { ticket_id, tone = 'professional' } = req.body;
    if (!ticket_id) return res.status(400).json({ error: 'ticket_id required' });
    const ticket = storeQuery.getTicketById(ticket_id, req.user.company_id);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    const kbEntries = storeQuery.getKB(req.user.company_id);
    const company = storeQuery.findCompanyById(req.user.company_id);
    const t0 = Date.now();
    const result = await generateReplySuggestion({ ticket, kbEntries, tone, companyName: company?.name || 'notre entreprise' });
    const ms = Date.now() - t0;
    const suggestion = storeQuery.saveAiSuggestion({ ticket_id, company_id: req.user.company_id, agent_id: req.user.id, suggestion_text: result.text, model_used: result.model, response_time_ms: ms });
    res.json({ suggestion_id: suggestion.id, text: result.text, tone, language: ticket.language, kb_used: result.kb_used, kb_entries: result.kb_entries, response_time_ms: ms, note: result.note });
  } catch (err) { res.status(500).json({ error: 'Failed to generate suggestion' }); }
});

router.post('/feedback', authenticate, async (req, res) => {
  try {
    const { suggestion_id, action } = req.body;
    storeQuery.updateAiSuggestion(suggestion_id, { action });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

router.post('/classify', authenticate, async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: 'content required' });
    res.json(await classifyTicket(content));
  } catch (err) { res.status(500).json({ error: 'Classification failed' }); }
});

router.post('/summarize', authenticate, async (req, res) => {
  try {
    const { ticket_id } = req.body;
    if (!ticket_id) return res.status(400).json({ error: 'ticket_id required' });
    const messages = storeQuery.getTicketMessages(ticket_id);
    res.json(await summarizeTicket(messages));
  } catch (err) { res.status(500).json({ error: 'Summarization failed' }); }
});

router.get('/stats', authenticate, async (req, res) => {
  try {
    const s = store.ai_suggestions.filter(x => x.company_id === req.user.company_id);
    const total = s.length;
    const sent_as_is = s.filter(x => x.action === 'sent_as_is').length;
    const edited = s.filter(x => x.action === 'edited_then_sent').length;
    const discarded = s.filter(x => x.action === 'discarded').length;
    const avg_ms = total > 0 ? Math.round(s.reduce((a, x) => a + (x.response_time_ms || 0), 0) / total) : 0;
    res.json({ total_suggestions: total, sent_as_is, edited_then_sent: edited, discarded, pending: s.filter(x => x.action === 'pending').length, adoption_rate: total > 0 ? Math.round(((sent_as_is + edited) / total) * 100) : 0, direct_send_rate: total > 0 ? Math.round((sent_as_is / total) * 100) : 0, avg_response_time_ms: avg_ms, time_saved_min: (sent_as_is + edited) * 8 });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

export default router;
