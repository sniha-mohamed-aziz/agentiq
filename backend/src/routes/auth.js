import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { storeQuery, store } from '../db/memoryStore.js';
import { v4 as uuidv4 } from 'uuid';
import { authenticate, adminOnly } from '../middleware/auth.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
    const user = storeQuery.findUser(email.toLowerCase().trim());
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    // Block supervisor role (removed)
    if (user.role === 'supervisor') return res.status(403).json({ error: 'This role is no longer active.' });
    user.last_login = new Date().toISOString();
    const token = jwt.sign({ userId: user.id, companyId: user.company_id, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    const company = storeQuery.findCompanyById(user.company_id);
    res.json({ token, user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role, company_id: user.company_id }, company: { id: company.id, name: company.name, plan: company.plan, language_primary: company.language_primary } });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

router.get('/me', authenticate, (req, res) => {
  const company = storeQuery.findCompanyById(req.user.company_id);
  res.json({ user: { id: req.user.id, email: req.user.email, full_name: req.user.full_name, role: req.user.role, company_id: req.user.company_id }, company: { id: company?.id, name: company?.name, plan: company?.plan } });
});

// Admin: create agent
router.post('/agents', authenticate, adminOnly, async (req, res) => {
  try {
    const { email, password, full_name } = req.body;
    if (!email || !password || !full_name) return res.status(400).json({ error: 'email, password, full_name required' });
    if (storeQuery.findUser(email.toLowerCase())) return res.status(409).json({ error: 'Email already in use' });
    const password_hash = await bcrypt.hash(password, 10);
    const user = { id: uuidv4(), company_id: req.user.company_id, email: email.toLowerCase(), password_hash, full_name, role: 'agent', is_active: true, last_login: null, created_at: new Date().toISOString() };
    store.users.push(user);
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'agent_created', entity_id: user.id, details: `Agent ${full_name} created` });
    res.status(201).json({ user: { id: user.id, email: user.email, full_name: user.full_name, role: user.role, is_active: user.is_active } });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

// Admin: list agents
router.get('/agents', authenticate, adminOnly, (req, res) => {
  const agents = store.users
    .filter(u => u.company_id === req.user.company_id && u.role === 'agent')
    .map(u => ({ id: u.id, email: u.email, full_name: u.full_name, role: u.role, is_active: u.is_active, last_login: u.last_login, created_at: u.created_at }));
  res.json({ agents });
});

// Admin: toggle agent active
router.patch('/agents/:id', authenticate, adminOnly, async (req, res) => {
  try {
    const { is_active, full_name, password } = req.body;
    const user = storeQuery.findUserById(req.params.id);
    if (!user || user.company_id !== req.user.company_id) return res.status(404).json({ error: 'Agent not found' });
    if (is_active !== undefined) user.is_active = is_active;
    if (full_name) user.full_name = full_name;
    if (password) user.password_hash = await bcrypt.hash(password, 10);
    storeQuery.addAuditLog({ company_id: req.user.company_id, user_id: req.user.id, action: 'agent_updated', entity_id: user.id });
    res.json({ user: { id: user.id, email: user.email, full_name: user.full_name, is_active: user.is_active } });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

export default router;
