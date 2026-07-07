import express from 'express';
import { authenticate, adminOnly } from '../middleware/auth.js';
import { storeQuery, store } from '../db/memoryStore.js';

const router = express.Router();

router.get('/stats', authenticate, async (req, res) => {
  try { res.json(storeQuery.getDashboardStats(req.user.company_id)); }
  catch (err) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/agents', authenticate, adminOnly, async (req, res) => {
  try {
    const tickets = store.tickets.filter(t => t.company_id === req.user.company_id);
    const agents = store.users.filter(u => u.company_id === req.user.company_id && u.role === 'agent');
    const result = agents.map(a => {
      const at = tickets.filter(t => t.assigned_to === a.id);
      const resolved = at.filter(t => t.status === 'resolved');
      const active = at.filter(t => !['resolved','closed'].includes(t.status));
      const sug = store.ai_suggestions.filter(s => s.agent_id === a.id && s.company_id === req.user.company_id);
      const aiUsed = sug.filter(s => ['sent_as_is','edited_then_sent'].includes(s.action)).length;
      const rts = at.filter(t => t.first_response_at).map(t => (new Date(t.first_response_at) - new Date(t.created_at)) / 60000);
      return {
        agent: { id: a.id, full_name: a.full_name, email: a.email, is_active: a.is_active, last_login: a.last_login },
        tickets_assigned: at.length, tickets_resolved: resolved.length, tickets_active: active.length,
        resolution_rate: at.length > 0 ? Math.round((resolved.length / at.length) * 100) : 0,
        avg_response_time_min: rts.length > 0 ? Math.round(rts.reduce((a, b) => a + b, 0) / rts.length) : null,
        ai_suggestions_used: sug.length, ai_adoption_rate: sug.length > 0 ? Math.round((aiUsed / sug.length) * 100) : 0,
        time_saved_min: aiUsed * 8
      };
    });
    res.json({ agents: result });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/trends', authenticate, async (req, res) => {
  try {
    const tickets = store.tickets.filter(t => t.company_id === req.user.company_id);
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d.toISOString().split('T')[0]; });
    const trend = days.map(day => {
      const dt = tickets.filter(t => t.created_at.startsWith(day));
      return { date: day, total: dt.length, resolved: dt.filter(t => t.status === 'resolved').length, open: dt.filter(t => t.status !== 'resolved' && t.status !== 'closed').length };
    });
    res.json({ trend });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/kb', authenticate, (req, res) => res.json({ entries: storeQuery.getKB(req.user.company_id) }));

router.post('/kb', authenticate, adminOnly, (req, res) => {
  try {
    const { title, content, category, language = 'fr' } = req.body;
    if (!title || !content) return res.status(400).json({ error: 'title and content required' });
    const entry = storeQuery.addKBEntry({ company_id: req.user.company_id, title, content, category, language, created_by: req.user.id });
    res.status(201).json({ entry });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/audit-logs', authenticate, adminOnly, (req, res) => {
  const logs = store.audit_logs.filter(l => l.company_id === req.user.company_id).slice(-100).reverse();
  res.json({ logs });
});

router.get('/roi', authenticate, adminOnly, (req, res) => {
  try {
    const tickets = store.tickets.filter(t => t.company_id === req.user.company_id);
    const sug = store.ai_suggestions.filter(s => s.company_id === req.user.company_id);
    const aiUsed = sug.filter(s => ['sent_as_is','edited_then_sent'].includes(s.action)).length;
    const timeSavedMin = aiUsed * 8;
    const costPerMin = 0.5; // €0.50/min agent cost
    const moneySaved = timeSavedMin * costPerMin;
    const avgHandleTimeWithAI = 6;  // min
    const avgHandleTimeWithout = 14; // min
    const efficiency = Math.round(((avgHandleTimeWithout - avgHandleTimeWithAI) / avgHandleTimeWithout) * 100);

    res.json({
      total_tickets: tickets.length,
      ai_assisted_responses: aiUsed,
      ai_adoption_rate: sug.length > 0 ? Math.round((aiUsed / sug.length) * 100) : 0,
      time_saved_min: timeSavedMin,
      time_saved_hours: Math.round(timeSavedMin / 60 * 10) / 10,
      cost_saved_eur: Math.round(moneySaved),
      efficiency_gain_pct: efficiency,
      avg_handle_time_with_ai_min: avgHandleTimeWithAI,
      avg_handle_time_without_min: avgHandleTimeWithout,
      tickets_resolved: tickets.filter(t => t.status === 'resolved').length,
      resolution_rate: tickets.length > 0 ? Math.round((tickets.filter(t=>t.status==='resolved').length / tickets.length) * 100) : 0
    });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

export default router;
