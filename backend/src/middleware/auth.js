import jwt from 'jsonwebtoken';
import { storeQuery } from '../db/memoryStore.js';

export const authenticate = (req, res, next) => {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) return res.status(401).json({ error: 'Authentication required' });
  try {
    const decoded = jwt.verify(h.split(' ')[1], process.env.JWT_SECRET || 'dev-secret-change-me');
    const user = storeQuery.findUserById(decoded.userId);
    if (!user || !user.is_active) return res.status(401).json({ error: 'User not found or inactive' });
    req.user = user;
    req.company = storeQuery.findCompanyById(user.company_id);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

export const requireRole = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'Insufficient permissions' });
  next();
};

export const adminOnly = requireRole('admin');
