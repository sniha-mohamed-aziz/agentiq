import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ticketsAPI, authAPI } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PRIORITY_CONFIG, STATUS_CONFIG, CATEGORY_CONFIG, SENTIMENT_CONFIG, CHANNEL_CONFIG, timeAgo, getInitials } from '../utils.js';
import { Search, Plus, RefreshCw, Inbox, AlertTriangle, Clock } from 'lucide-react';
import NewTicketModal from '../components/NewTicketModal.jsx';

const ALL_STATUSES = [
  { value: 'all', label: 'Tous' },
  { value: 'pending_admin_approval', label: 'En attente approbation' },
  { value: 'assigned', label: 'Assigné' },
  { value: 'accepted', label: 'Accepté' },
  { value: 'in_progress', label: 'En cours' },
  { value: 'pending_admin_review', label: 'Revue admin' },
  { value: 'escalated', label: 'Escaladé' },
  { value: 'resolved', label: 'Résolu' },
  { value: 'closed', label: 'Fermé' },
];

export default function TicketsPage() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showNew, setShowNew] = useState(false);
  const [total, setTotal] = useState(0);
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const fetch = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 100 };
      if (statusFilter !== 'all') params.status = statusFilter;
      if (search) params.search = search;
      const r = await ticketsAPI.list(params);
      setTickets(r.data.tickets || []);
      setTotal(r.data.pagination?.total || 0);
    } catch(e) { console.error(e); } finally { setLoading(false); }
  }, [statusFilter, search]);

  useEffect(() => { const t = setTimeout(fetch, search ? 400 : 0); return () => clearTimeout(t); }, [fetch]);

  const stats = {
    open: tickets.filter(t => !['resolved','closed'].includes(t.status)).length,
    critical: tickets.filter(t => t.priority === 'critical' && !['resolved','closed'].includes(t.status)).length,
    mine: tickets.filter(t => t.assigned_to === user?.id).length
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">{isAdmin ? 'Tous les tickets' : 'Mes tickets'}</h1>
            <p className="text-sm text-slate-500 mt-0.5">{total} tickets au total</p>
          </div>
          <div className="flex gap-3">
            <button onClick={fetch} className="btn-ghost"><RefreshCw className="w-4 h-4" /></button>
            {isAdmin && <button onClick={() => setShowNew(true)} className="btn-primary"><Plus className="w-4 h-4" />Nouveau ticket</button>}
          </div>
        </div>
        <div className="flex gap-4 mt-3">
          <div className="flex items-center gap-1.5 text-sm text-slate-600"><Inbox className="w-4 h-4" /><span className="font-medium">{stats.open}</span> actifs</div>
          {stats.critical > 0 && <div className="flex items-center gap-1.5 text-sm text-red-600"><AlertTriangle className="w-4 h-4" /><span className="font-medium">{stats.critical}</span> critiques</div>}
          {!isAdmin && <div className="flex items-center gap-1.5 text-sm text-brand-600"><Clock className="w-4 h-4" /><span className="font-medium">{stats.mine}</span> assignés à moi</div>}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border-b border-slate-100 px-6 py-3 flex items-center gap-3 flex-shrink-0 overflow-x-auto">
        <div className="relative flex-shrink-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Rechercher..." className="input pl-9 w-64 text-sm py-1.5" />
        </div>
        <div className="flex gap-1 flex-shrink-0">
          {(isAdmin ? ALL_STATUSES : ALL_STATUSES.filter(s => !['pending_admin_approval'].includes(s.value))).map(f => (
            <button key={f.value} onClick={() => setStatusFilter(f.value)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap transition-colors ${statusFilter === f.value ? 'bg-brand-100 text-brand-700' : 'text-slate-500 hover:bg-slate-100'}`}
            >{f.label}</button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="p-6 space-y-3">{[...Array(5)].map((_,i) => <div key={i} className="card p-4"><div className="skeleton h-16 rounded" /></div>)}</div>
        ) : tickets.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-400">
            <Inbox className="w-12 h-12 mb-3 opacity-40" />
            <p className="font-medium">Aucun ticket trouvé</p>
          </div>
        ) : (
          <div className="p-4 space-y-2">
            {tickets.map(t => <TicketRow key={t.id} ticket={t} onClick={() => navigate(`/tickets/${t.id}`)} currentUserId={user?.id} />)}
          </div>
        )}
      </div>

      {showNew && <NewTicketModal onClose={() => setShowNew(false)} onCreated={() => { setShowNew(false); fetch(); }} />}
    </div>
  );
}

function TicketRow({ ticket, onClick, currentUserId }) {
  const pr = PRIORITY_CONFIG[ticket.priority] || PRIORITY_CONFIG.medium;
  const st = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.assigned;
  const cat = CATEGORY_CONFIG[ticket.category] || CATEGORY_CONFIG.other;
  const sen = SENTIMENT_CONFIG[ticket.sentiment] || SENTIMENT_CONFIG.neutral;
  const ch = CHANNEL_CONFIG[ticket.channel] || CHANNEL_CONFIG.email;
  const isMyTicket = ticket.assigned_to === currentUserId;

  return (
    <div onClick={onClick} className={`card p-4 hover:border-brand-200 hover:shadow-md cursor-pointer transition-all group ${isMyTicket ? 'border-brand-100' : ''}`}>
      <div className="flex items-start gap-3">
        <div className={`w-1 self-stretch rounded-full flex-shrink-0 ${pr.dot}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                <span className="text-xs text-slate-400 font-mono">#{ticket.ticket_number}</span>
                <span className={`badge ${pr.color} text-xs`}>{pr.label}</span>
                <span className={`badge ${st.color} text-xs`}>{st.label}</span>
                <span className="text-xs text-slate-500">{cat.emoji} {cat.label}</span>
                {ticket.ai_confidence && <span className="text-xs text-brand-500">✦ {Math.round(ticket.ai_confidence*100)}%</span>}
              </div>
              <h3 className="font-medium text-slate-900 text-sm truncate group-hover:text-brand-700">{ticket.subject}</h3>
              <div className="flex items-center gap-3 mt-1 text-xs text-slate-500">
                <span>{ticket.customer_name}</span>
                <span>·</span>
                <span>{ch.icon} {ch.label}</span>
                {ticket.sentiment && <><span>·</span><span className={sen.color}>{sen.emoji} {sen.label}</span></>}
                {ticket.assigned_to_name && <><span>·</span><span className="text-brand-600">→ {ticket.assigned_to_name}</span></>}
              </div>
            </div>
            <div className="text-xs text-slate-400 flex-shrink-0">{timeAgo(ticket.created_at)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
