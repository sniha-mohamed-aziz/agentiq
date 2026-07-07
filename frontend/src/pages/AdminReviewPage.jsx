import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ticketsAPI } from '../services/api.js';

import { PRIORITY_CONFIG, STATUS_CONFIG, CATEGORY_CONFIG, SENTIMENT_CONFIG, confidenceBg, confidenceColor, timeAgo, getInitials } from '../utils.js';
import { ClipboardCheck, Check, X, Edit3, Loader2, RefreshCw, Sparkles, User, AlertTriangle, Send, RotateCcw } from 'lucide-react';

export default function AdminReviewPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('approval');
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const [r1, r2] = await Promise.all([
        ticketsAPI.list({ status: 'pending_admin_approval' }),
        ticketsAPI.list({ status: 'pending_admin_review' })
      ]);
      setTickets([...(r1.data.tickets||[]), ...(r2.data.tickets||[])]);
    } catch(e) { console.error(e); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const approval = tickets.filter(t => t.status === 'pending_admin_approval');
  const review = tickets.filter(t => t.status === 'pending_admin_review');
  const current = activeTab === 'approval' ? approval : review;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Revue Admin</h1>
            <p className="text-sm text-slate-500 mt-0.5">
              {approval.length} approbation(s) · {review.length} revue(s) de réponse
            </p>
          </div>
          <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /></button>
        </div>
        <div className="flex gap-1 mt-4">
          {[['approval', `Approbation IA (${approval.length})`, 'amber'], ['review', `Revue réponses (${review.length})`, 'purple']].map(([tab, label, color]) => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors ${activeTab === tab
                ? color === 'amber' ? 'bg-amber-100 text-amber-800' : 'bg-purple-100 text-purple-800'
                : 'text-slate-500 hover:bg-slate-100'}`}
            >{label}</button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center h-40"><Loader2 className="w-6 h-6 animate-spin text-brand-500" /></div>
        ) : current.length === 0 ? (
          <div className="text-center py-20 text-slate-400">
            <Check className="w-12 h-12 mx-auto mb-3 text-green-400 opacity-60" />
            <p className="font-medium">Aucun ticket en attente dans cette catégorie</p>
          </div>
        ) : (
          <div className="space-y-4 max-w-4xl">
            {current.map(ticket => (
              activeTab === 'approval'
                ? <ApprovalCard key={ticket.id} ticket={ticket} onAction={load} onView={() => navigate(`/tickets/${ticket.id}`)} />
                : <ReviewCard key={ticket.id} ticket={ticket} onAction={load} onView={() => navigate(`/tickets/${ticket.id}`)} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ApprovalCard({ ticket, onAction, onView }) {
  const [agents, setAgents] = useState([]);
  const [selectedAgent, setSelectedAgent] = useState(ticket.ai_suggested_agent || '');
  const [priority, setPriority] = useState(ticket.ai_suggested_priority || ticket.priority);
  const [subject, setSubject] = useState(ticket.subject);
  const [loading, setLoading] = useState(false);
  const [showEdit, setShowEdit] = useState(false);

  useEffect(() => {
    import('../services/api.js').then(m => m.authAPI.listAgents().then(r => setAgents(r.data.agents || [])));
  }, []);

  const approve = async () => {
    if (!selectedAgent) { alert('Veuillez sélectionner un agent'); return; }
    setLoading(true);
    try {
      await ticketsAPI.approve(ticket.id, { assigned_to: selectedAgent, priority, subject });
      onAction();
    } finally { setLoading(false); }
  };

  const reject = async () => {
    const reason = prompt('Raison du rejet:');
    if (reason === null) return;
    setLoading(true);
    try { await ticketsAPI.reject(ticket.id, reason); onAction(); } finally { setLoading(false); }
  };

  const priority_cfg = PRIORITY_CONFIG[ticket.ai_suggested_priority || ticket.priority] || PRIORITY_CONFIG.medium;
  const category_cfg = CATEGORY_CONFIG[ticket.category] || CATEGORY_CONFIG.other;
  const sentiment_cfg = SENTIMENT_CONFIG[ticket.sentiment] || SENTIMENT_CONFIG.neutral;

  return (
    <div className="card p-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <span className="text-xs text-slate-400 font-mono">#{ticket.ticket_number}</span>
            <span className={`badge ${priority_cfg.color} text-xs`}>{priority_cfg.label}</span>
            <span className={`badge ${category_cfg.color} text-xs`}>{category_cfg.emoji} {category_cfg.label}</span>
            <span className={`text-xs ${sentiment_cfg.color}`}>{sentiment_cfg.emoji} {sentiment_cfg.label}</span>
          </div>
          {showEdit ? (
            <input className="input text-sm font-medium w-full" value={subject} onChange={e => setSubject(e.target.value)} />
          ) : (
            <h3 className="font-semibold text-slate-900 text-sm">{subject}</h3>
          )}
          <p className="text-xs text-slate-500 mt-1">{ticket.customer_name} · {ticket.customer_email} · {timeAgo(ticket.created_at)}</p>
        </div>
        {ticket.ai_confidence && (
          <div className={`flex-shrink-0 px-2.5 py-1 rounded-lg border text-xs font-semibold ${confidenceBg(ticket.ai_confidence)} ${confidenceColor(ticket.ai_confidence)}`}>
            <Sparkles className="w-3 h-3 inline mr-1" />
            {Math.round(ticket.ai_confidence * 100)}% confiance IA
          </div>
        )}
      </div>

      {/* AI Summary */}
      {ticket.ai_summary && (
        <div className="bg-brand-50 border border-brand-100 rounded-lg p-3 mb-4">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Sparkles className="w-3.5 h-3.5 text-brand-500" />
            <span className="text-xs font-semibold text-brand-700">Résumé IA</span>
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">{ticket.ai_summary}</p>
        </div>
      )}

      {/* Original message preview */}
      {ticket._first_message && (
        <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 mb-4">
          <p className="text-xs font-medium text-slate-500 mb-1">Message original du client</p>
          <p className="text-xs text-slate-700 line-clamp-3">{ticket._first_message}</p>
        </div>
      )}

      {/* Edit controls */}
      {showEdit && (
        <div className="grid grid-cols-2 gap-3 mb-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Priorité</label>
            <select className="input text-sm" value={priority} onChange={e => setPriority(e.target.value)}>
              {['low','medium','high','critical'].map(p => <option key={p} value={p}>{PRIORITY_CONFIG[p]?.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Assigner à</label>
            <select className="input text-sm" value={selectedAgent} onChange={e => setSelectedAgent(e.target.value)}>
              <option value="">Choisir un agent...</option>
              {agents.map(a => <option key={a.id} value={a.id}>{a.full_name}</option>)}
            </select>
          </div>
        </div>
      )}

      {!showEdit && (
        <div className="flex items-center gap-3 mb-4">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-600 mb-1">Assigner à</label>
            <select className="input text-sm" value={selectedAgent} onChange={e => setSelectedAgent(e.target.value)}>
              <option value="">Choisir un agent...</option>
              {agents.map(a => <option key={a.id} value={a.id}>{a.full_name}{ticket.ai_suggested_agent === a.id ? ' ⚡ suggéré' : ''}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Priorité</label>
            <select className="input text-sm w-32" value={priority} onChange={e => setPriority(e.target.value)}>
              {['low','medium','high','critical'].map(p => <option key={p} value={p}>{PRIORITY_CONFIG[p]?.label}</option>)}
            </select>
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={approve} disabled={loading || !selectedAgent} className="btn-primary text-xs py-1.5 gap-1.5">
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
          Approuver & Assigner
        </button>
        <button onClick={() => setShowEdit(!showEdit)} className="btn-secondary text-xs py-1.5 gap-1.5">
          <Edit3 className="w-3.5 h-3.5" />
          {showEdit ? 'Réduire' : 'Modifier'}
        </button>
        <button onClick={onView} className="btn-ghost text-xs py-1.5">Voir le ticket complet</button>
        <button onClick={reject} disabled={loading} className="btn-ghost text-xs py-1.5 text-red-600 hover:bg-red-50 ml-auto">
          <X className="w-3.5 h-3.5" /> Rejeter
        </button>
      </div>
    </div>
  );
}

function ReviewCard({ ticket, onAction, onView }) {
  const [loading, setLoading] = useState({});
  const [messages, setMessages] = useState([]);
  const [editedReply, setEditedReply] = useState('');
  const [showEdit, setShowEdit] = useState(false);

  useEffect(() => {
    ticketsAPI.get(ticket.id).then(r => {
      const msgs = r.data.messages || [];
      setMessages(msgs);
      const agentReply = [...msgs].reverse().find(m => m.sender_type === 'agent' && !m.is_internal);
      if (agentReply) setEditedReply(agentReply.content);
    });
  }, [ticket.id]);

  const act = async (action, data = {}) => {
    setLoading(l => ({ ...l, [action]: true }));
    try {
      if (action === 'send') await ticketsAPI.sendToClient(ticket.id, { content: editedReply, edited: showEdit });
      else if (action === 'revision') {
        const reason = prompt('Raison de la révision demandée:');
        if (!reason) { setLoading(l => ({ ...l, [action]: false })); return; }
        await ticketsAPI.requestRevision(ticket.id, reason);
      }
      onAction();
    } finally { setLoading(l => ({ ...l, [action]: false })); }
  };

  const agentReply = [...messages].reverse().find(m => m.sender_type === 'agent' && !m.is_internal);

  return (
    <div className="card p-5">
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-xs text-slate-400 font-mono">#{ticket.ticket_number}</span>
            <span className={`badge ${PRIORITY_CONFIG[ticket.priority]?.color} text-xs`}>{PRIORITY_CONFIG[ticket.priority]?.label}</span>
            <span className="badge bg-purple-100 text-purple-700 text-xs">Réponse agent prête</span>
          </div>
          <h3 className="font-semibold text-slate-900 text-sm">{ticket.subject}</h3>
          <p className="text-xs text-slate-500 mt-1">{ticket.customer_name} · assigné à {ticket.assigned_to_name}</p>
        </div>
      </div>

      {/* Customer message */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 mb-3">
        <p className="text-xs font-medium text-slate-500 mb-1">Message du client</p>
        <p className="text-xs text-slate-700">{ticket._first_message}</p>
      </div>

      {/* Agent reply */}
      <div className="mb-4">
        <div className="flex items-center justify-between mb-1.5">
          <div className="flex items-center gap-1.5">
            <User className="w-3.5 h-3.5 text-brand-500" />
            <p className="text-xs font-medium text-brand-700">Réponse de l'agent {agentReply?.ai_generated ? '(IA)' : ''}</p>
          </div>
          <button onClick={() => setShowEdit(!showEdit)} className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1">
            <Edit3 className="w-3 h-3" />{showEdit ? 'Annuler modif.' : 'Modifier'}
          </button>
        </div>
        {showEdit ? (
          <textarea className="input resize-none text-sm w-full" rows={5} value={editedReply} onChange={e => setEditedReply(e.target.value)} />
        ) : (
          <div className="bg-brand-50 border border-brand-200 rounded-lg p-3">
            <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">{editedReply || agentReply?.content}</p>
          </div>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-wrap">
        <button onClick={() => act('send')} disabled={loading.send} className="btn-primary text-xs py-1.5 gap-1.5">
          {loading.send ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          {showEdit ? 'Envoyer version modifiée' : 'Approuver & Envoyer au client'}
        </button>
        <button onClick={() => act('revision')} disabled={loading.revision} className="btn-secondary text-xs py-1.5 gap-1.5">
          <RotateCcw className="w-3.5 h-3.5" />Demander révision
        </button>
        <button onClick={onView} className="btn-ghost text-xs py-1.5">Voir ticket complet</button>
      </div>
    </div>
  );
}
