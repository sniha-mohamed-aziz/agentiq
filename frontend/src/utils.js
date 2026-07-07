export const PRIORITY_CONFIG = {
  critical: { label: 'Critique', color: 'text-red-700 bg-red-50 border border-red-200', dot: 'bg-red-500', ring: 'ring-red-200' },
  high:     { label: 'Haute',    color: 'text-orange-700 bg-orange-50 border border-orange-200', dot: 'bg-orange-500', ring: 'ring-orange-200' },
  medium:   { label: 'Moyenne',  color: 'text-yellow-700 bg-yellow-50 border border-yellow-200', dot: 'bg-yellow-500', ring: 'ring-yellow-200' },
  low:      { label: 'Faible',   color: 'text-slate-600 bg-slate-50 border border-slate-200',   dot: 'bg-slate-400', ring: 'ring-slate-200' }
};

export const STATUS_CONFIG = {
  new_email:              { label: 'Nouvel Email',        color: 'text-sky-700 bg-sky-50',       step: 1 },
  ai_processing:          { label: 'IA en traitement',    color: 'text-violet-700 bg-violet-50', step: 2 },
  pending_admin_approval: { label: 'En attente Admin',    color: 'text-amber-700 bg-amber-50',   step: 3 },
  assigned:               { label: 'Assigné',             color: 'text-blue-700 bg-blue-50',     step: 4 },
  accepted:               { label: 'Accepté',             color: 'text-indigo-700 bg-indigo-50', step: 5 },
  in_progress:            { label: 'En cours',            color: 'text-orange-700 bg-orange-50', step: 6 },
  pending_admin_review:   { label: 'Revue Admin',         color: 'text-purple-700 bg-purple-50', step: 7 },
  waiting_for_info:       { label: 'En attente info',     color: 'text-teal-700 bg-teal-50',     step: 6 },
  escalated:              { label: 'Escaladé',            color: 'text-red-700 bg-red-50',       step: 6 },
  resolved:               { label: 'Résolu',              color: 'text-green-700 bg-green-50',   step: 8 },
  closed:                 { label: 'Fermé',               color: 'text-slate-600 bg-slate-100',  step: 9 }
};

export const CATEGORY_CONFIG = {
  billing:      { label: 'Facturation',  emoji: '💳', color: 'bg-blue-100 text-blue-700' },
  technical:    { label: 'Technique',    emoji: '🔧', color: 'bg-orange-100 text-orange-700' },
  complaint:    { label: 'Réclamation', emoji: '⚠️',  color: 'bg-red-100 text-red-700' },
  information:  { label: 'Information', emoji: 'ℹ️',  color: 'bg-slate-100 text-slate-700' },
  cancellation: { label: 'Résiliation', emoji: '🚪', color: 'bg-purple-100 text-purple-700' },
  other:        { label: 'Autre',       emoji: '📋', color: 'bg-slate-100 text-slate-600' }
};

export const SENTIMENT_CONFIG = {
  angry:    { label: 'Très mécontent', emoji: '😡', color: 'text-red-600' },
  negative: { label: 'Mécontent',      emoji: '😞', color: 'text-orange-600' },
  neutral:  { label: 'Neutre',         emoji: '😐', color: 'text-slate-500' },
  positive: { label: 'Satisfait',      emoji: '😊', color: 'text-green-600' }
};

export const CHANNEL_CONFIG = {
  email:    { label: 'Email',     icon: '📧' },
  chat:     { label: 'Chat',      icon: '💬' },
  whatsapp: { label: 'WhatsApp', icon: '📱' },
  phone:    { label: 'Téléphone', icon: '📞' },
  manual:   { label: 'Manuel',   icon: '✏️' }
};

export function timeAgo(d) {
  if (!d) return '—';
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return "à l'instant";
  if (s < 3600) return `il y a ${Math.floor(s/60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s/3600)}h`;
  if (s < 604800) return `il y a ${Math.floor(s/86400)}j`;
  return new Date(d).toLocaleDateString('fr-FR');
}

export function formatTime(d) {
  if (!d) return '';
  return new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
}

export function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

export function confidenceColor(score) {
  if (!score) return 'text-slate-400';
  if (score >= 0.85) return 'text-green-600';
  if (score >= 0.65) return 'text-yellow-600';
  return 'text-red-600';
}

export function confidenceBg(score) {
  if (!score) return 'bg-slate-100';
  if (score >= 0.85) return 'bg-green-50 border-green-200';
  if (score >= 0.65) return 'bg-yellow-50 border-yellow-200';
  return 'bg-red-50 border-red-200';
}
