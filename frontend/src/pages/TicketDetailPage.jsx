import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ticketsAPI, aiAPI } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PRIORITY_CONFIG, STATUS_CONFIG, CATEGORY_CONFIG, SENTIMENT_CONFIG, CHANNEL_CONFIG, confidenceColor, confidenceBg, timeAgo, formatTime, formatDate, getInitials } from '../utils.js';
import { ArrowLeft, Sparkles, Send, RefreshCw, Check, X, Edit3, Clock, User, ChevronDown, Loader2, AlertTriangle, MessageSquare, CheckCircle2, RotateCcw, ShieldCheck, UserCheck } from 'lucide-react';

const TONES = [
  { value: 'professional', label: 'Professionnel' },
  { value: 'empathetic', label: 'Empathique' },
  { value: 'friendly', label: 'Amical' }
];

export default function TicketDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [isInternal, setIsInternal] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiTone, setAiTone] = useState('professional');
  const [suggestionId, setSuggestionId] = useState(null);
  const [aiApplied, setAiApplied] = useState(false);
  const [showTones, setShowTones] = useState(false);
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState({});
  const messagesEnd = useRef(null);

  const load = useCallback(async () => {
    try {
      const r = await ticketsAPI.get(id);
      setTicket(r.data.ticket);
      setMessages(r.data.messages || []);
    } catch { navigate('/tickets'); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { messagesEnd.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const act = async (key, fn) => {
    setActionLoading(l => ({ ...l, [key]: true }));
    try { await fn(); await load(); } finally { setActionLoading(l => ({ ...l, [key]: false })); }
  };

  const generateAI = async () => {
    setAiLoading(true); setAiSuggestion(null); setAiApplied(false);
    try {
      const r = await aiAPI.suggest(id, aiTone);
      setAiSuggestion(r.data.text); setSuggestionId(r.data.suggestion_id);
    } finally { setAiLoading(false); }
  };

  const applySuggestion = () => { setReplyText(aiSuggestion); setAiApplied(true); };

  const sendDirectly = async () => {
    setSending(true);
    try {
      if (!ticket) return;
      if (isAdmin) {
        await ticketsAPI.sendToClient(id, { content: aiSuggestion });
      } else {
        await ticketsAPI.submitResponse(id, { content: aiSuggestion, ai_generated: true });
      }
      if (suggestionId) await aiAPI.feedback(suggestionId, 'sent_as_is');
      setAiSuggestion(null); setSuggestionId(null); await load();
    } finally { setSending(false); }
  };

  const handleSend = async () => {
    if (!replyText.trim()) return;
    setSending(true);
    try {
      if (isInternal) {
        await ticketsAPI.addMessage(id, { content: replyText, is_internal: true });
      } else if (!isAdmin && ['accepted','in_progress'].includes(ticket?.status)) {
        await ticketsAPI.submitResponse(id, { content: replyText, ai_generated: false, ai_edited: aiApplied });
        if (suggestionId) await aiAPI.feedback(suggestionId, 'edited_then_sent');
      } else if (isAdmin && ticket?.status === 'pending_admin_review') {
        await ticketsAPI.sendToClient(id, { content: replyText, edited: aiApplied });
      } else {
        await ticketsAPI.addMessage(id, { content: replyText, is_internal: false });
      }
      setReplyText(''); setAiSuggestion(null); setSuggestionId(null); setAiApplied(false);
      await load();
    } finally { setSending(false); }
  };

  if (loading) return <div className="flex-1 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-brand-500" /></div>;
  if (!ticket) return null;

  const pr = PRIORITY_CONFIG[ticket.priority] || PRIORITY_CONFIG.medium;
  const st = STATUS_CONFIG[ticket.status] || STATUS_CONFIG.assigned;
  const cat = CATEGORY_CONFIG[ticket.category] || CATEGORY_CONFIG.other;
  const sen = SENTIMENT_CONFIG[ticket.sentiment] || SENTIMENT_CONFIG.neutral;
  const ch = CHANNEL_CONFIG[ticket.channel] || CHANNEL_CONFIG.email;

  const canAgentWork = !isAdmin && ['accepted','in_progress'].includes(ticket.status) && ticket.assigned_to === user.id;
  const canAdminSend = isAdmin && ticket.status === 'pending_admin_review';
  const showReplyBox = canAgentWork || canAdminSend || isAdmin;
  const sendLabel = !isAdmin ? 'Soumettre à l\'admin' : ticket.status === 'pending_admin_review' ? 'Envoyer au client' : 'Ajouter note interne';

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Top bar */}
      <div className="bg-white border-b border-slate-200 px-6 py-3 flex items-center gap-4 flex-shrink-0">
        <button onClick={() => navigate(-1)} className="btn-ghost -ml-2"><ArrowLeft className="w-4 h-4" /></button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs text-slate-400 font-mono">#{ticket.ticket_number}</span>
            <span className={`badge ${pr.color} text-xs`}>{pr.label}</span>
            <span className={`badge ${st.color} text-xs`}>{st.label}</span>
            <span className="text-xs text-slate-500">{cat.emoji} {cat.label}</span>
            {ticket.ai_confidence && <span className={`text-xs font-medium ${confidenceColor(ticket.ai_confidence)}`}>✦ {Math.round(ticket.ai_confidence*100)}% IA</span>}
          </div>
          <h1 className="font-semibold text-slate-900 text-sm truncate">{ticket.subject}</h1>
        </div>
        {/* Workflow action buttons */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {/* Agent: accept assigned ticket */}
          {!isAdmin && ticket.status === 'assigned' && ticket.assigned_to === user.id && (
            <button onClick={() => act('accept', () => ticketsAPI.accept(id))} disabled={actionLoading.accept} className="btn-primary text-xs py-1.5 gap-1.5">
              {actionLoading.accept ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserCheck className="w-3.5 h-3.5" />}
              Accepter le ticket
            </button>
          )}
          {!isAdmin && ticket.status === 'assigned' && ticket.assigned_to === user.id && (
            <button onClick={() => { const r = prompt('Raison du refus:'); if(r) act('agentReject', () => ticketsAPI.agentReject(id, r)); }} className="btn-secondary text-xs py-1.5 text-red-600 gap-1.5">
              <X className="w-3.5 h-3.5" />Refuser
            </button>
          )}
          {/* Admin: approve/assign */}
          {isAdmin && ticket.status === 'pending_admin_approval' && (
            <button onClick={() => navigate('/review')} className="btn-primary text-xs py-1.5 gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />Approuver dans Revue Admin
            </button>
          )}
          {/* Admin: resolve / escalate */}
          {isAdmin && !['resolved','closed','new_email','pending_admin_approval'].includes(ticket.status) && (
            <button onClick={() => act('resolve', () => ticketsAPI.update(id, { status: 'resolved' }))} disabled={actionLoading.resolve} className="btn-secondary text-xs py-1.5 gap-1.5">
              <Check className="w-3.5 h-3.5 text-green-500" />Résoudre
            </button>
          )}
          {isAdmin && !['escalated','resolved','closed'].includes(ticket.status) && (
            <button onClick={() => act('escalate', () => ticketsAPI.update(id, { status: 'escalated' }))} disabled={actionLoading.escalate} className="btn-ghost text-xs py-1.5 text-red-600">
              <AlertTriangle className="w-3.5 h-3.5" />Escalader
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left: conversation */}
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m,i) => <MessageBubble key={m.id||i} message={m} />)}
            <div ref={messagesEnd} />
          </div>

          {/* AI Suggestion */}
          {(aiSuggestion || aiLoading) && (
            <div className="mx-4 mb-3 ai-suggestion-box rounded-xl p-4 fade-in">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-brand-500" />
                  <span className="text-sm font-semibold text-brand-700">Suggestion IA</span>
                  <span className="badge bg-brand-100 text-brand-600 text-xs">{aiTone}</span>
                </div>
                <button onClick={() => { setAiSuggestion(null); setSuggestionId(null); }} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
              </div>
              {aiLoading ? (
                <div className="flex items-center gap-3 py-4">
                  <div className="flex gap-1"><span className="typing-dot"/><span className="typing-dot"/><span className="typing-dot"/></div>
                  <span className="text-sm text-slate-500">Génération en cours...</span>
                </div>
              ) : (
                <>
                  <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed mb-4">{aiSuggestion}</p>
                  <div className="flex gap-2 flex-wrap">
                    <button onClick={sendDirectly} disabled={sending} className="btn-primary text-xs py-1.5">
                      <Send className="w-3.5 h-3.5" />{canAdminSend ? 'Envoyer au client' : 'Soumettre directement'}
                    </button>
                    <button onClick={applySuggestion} className="btn-secondary text-xs py-1.5"><Edit3 className="w-3.5 h-3.5" />Modifier avant envoi</button>
                    <button onClick={generateAI} className="btn-ghost text-xs py-1.5"><RefreshCw className="w-3.5 h-3.5" />Regénérer</button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Reply box — shown for admin always, for agent when accepted/in_progress */}
          {showReplyBox && (
            <div className="border-t border-slate-200 bg-white p-4 flex-shrink-0">
              {/* Internal vs response toggle */}
              <div className="flex items-center gap-3 mb-3">
                {!isInternal && (
                  <span className="text-xs px-3 py-1 rounded-full bg-brand-100 text-brand-700 font-medium">
                    {canAgentWork ? '→ Soumettre à l\'admin' : canAdminSend ? '→ Envoyer au client' : 'Réponse'}
                  </span>
                )}
                <button onClick={() => setIsInternal(!isInternal)}
                  className={`text-xs px-3 py-1 rounded-full transition-colors ${isInternal ? 'bg-amber-100 text-amber-700 font-medium' : 'text-slate-500 hover:bg-slate-100'}`}
                >
                  Note interne
                </button>
              </div>

              <div className={`rounded-xl border transition-colors ${isInternal ? 'border-amber-200 bg-amber-50/30' : 'border-slate-200'}`}>
                <textarea value={replyText} onChange={e => setReplyText(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && e.ctrlKey) handleSend(); }}
                  placeholder={isInternal ? 'Note interne (non visible par le client)...' : 'Votre réponse...'}
                  rows={4} className="w-full px-4 py-3 text-sm bg-transparent resize-none focus:outline-none placeholder-slate-400"
                />
                <div className="flex items-center justify-between px-4 py-2 border-t border-slate-100">
                  <div className="flex items-center gap-2">
                    {(canAgentWork || canAdminSend) && !isInternal && (
                      <div className="relative">
                        <div className="flex">
                          <button onClick={generateAI} disabled={aiLoading}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-gradient-to-r from-brand-500 to-purple-500 text-white rounded-l-lg hover:from-brand-600 hover:to-purple-600 disabled:opacity-50">
                            {aiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
                            Générer avec IA
                          </button>
                          <button onClick={() => setShowTones(!showTones)} className="px-2 py-1.5 text-xs bg-purple-500 text-white rounded-r-lg hover:bg-purple-600 border-l border-purple-400">
                            <ChevronDown className="w-3 h-3" />
                          </button>
                        </div>
                        {showTones && (
                          <div className="absolute bottom-full mb-1 left-0 bg-white border border-slate-200 rounded-lg shadow-lg p-1 z-10 w-40">
                            {TONES.map(t => (
                              <button key={t.value} onClick={() => { setAiTone(t.value); setShowTones(false); }}
                                className={`w-full text-left px-3 py-2 text-xs rounded-md hover:bg-slate-50 ${aiTone===t.value?'bg-brand-50 text-brand-700 font-medium':'text-slate-700'}`}
                              >{t.label}</button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    <span className="text-xs text-slate-400">Ctrl+Enter pour envoyer</span>
                  </div>
                  <button onClick={handleSend} disabled={!replyText.trim() || sending} className="btn-primary text-xs py-1.5">
                    {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                    {isInternal ? 'Ajouter note' : sendLabel}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Status info when agent can't act yet */}
          {!isAdmin && !canAgentWork && ticket.status === 'pending_admin_review' && (
            <div className="mx-4 mb-4 p-3 bg-purple-50 border border-purple-200 rounded-xl text-sm text-purple-800 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 flex-shrink-0" />
              Votre réponse est en cours de revue par l'admin. En attente d'approbation.
            </div>
          )}
          {!isAdmin && ticket.status === 'assigned' && ticket.assigned_to !== user.id && (
            <div className="mx-4 mb-4 p-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-600">Ce ticket est assigné à un autre agent.</div>
          )}
        </div>

        {/* Right sidebar */}
        <div className="w-64 border-l border-slate-200 bg-white flex-shrink-0 overflow-y-auto p-4 space-y-5">
          <section>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Client</h3>
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-sm">{getInitials(ticket.customer_name)}</div>
              <div>
                <div className="text-sm font-medium text-slate-900">{ticket.customer_name}</div>
                <div className="text-xs text-slate-500 break-all">{ticket.customer_email}</div>
              </div>
            </div>
          </section>

          <section>
            <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Détails</h3>
            <div className="space-y-2">
              <Row label="Canal" value={`${ch.icon} ${ch.label}`} />
              <Row label="Sentiment" value={<span className={sen.color}>{sen.emoji} {sen.label}</span>} />
              <Row label="Assigné à" value={ticket.assigned_to_name || '—'} />
              <Row label="Créé" value={timeAgo(ticket.created_at)} />
              {ticket.accepted_at && <Row label="Accepté" value={timeAgo(ticket.accepted_at)} />}
              {ticket.resolved_at && <Row label="Résolu" value={formatDate(ticket.resolved_at)} />}
            </div>
          </section>

          {ticket.ai_summary && (
            <section>
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Résumé IA</h3>
              <p className="text-xs text-slate-600 leading-relaxed bg-brand-50 border border-brand-100 rounded-lg p-3">{ticket.ai_summary}</p>
            </section>
          )}

          {ticket.metadata?.missing_info?.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold text-amber-600 uppercase tracking-wider mb-2 flex items-center gap-1"><AlertTriangle className="w-3 h-3" />Info manquante</h3>
              <ul className="space-y-1">{ticket.metadata.missing_info.map((info, i) => (<li key={i} className="text-xs text-amber-800 bg-amber-50 rounded px-2 py-1">· {info}</li>))}</ul>
            </section>
          )}

          <section>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Résumé IA</h3>
              <button onClick={async () => { setSummaryLoading(true); try { const r = await aiAPI.summarize(id); setSummary(r.data.summary); } finally { setSummaryLoading(false); } }}
                className="text-xs text-brand-600 font-medium flex items-center gap-1">
                {summaryLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}Générer
              </button>
            </div>
            {summary ? <p className="text-xs text-slate-600 leading-relaxed bg-brand-50 border border-brand-100 rounded-lg p-3">{summary}</p>
              : <p className="text-xs text-slate-400 italic">Cliquez Générer pour un résumé IA.</p>}
          </section>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message }) {
  const isCustomer = message.sender_type === 'customer';
  const isInternal = message.is_internal;
  const isSystem = message.sender_type === 'system';
  const isAI = message.ai_generated;

  if (isSystem) return (
    <div className="flex justify-center">
      <div className="bg-amber-50 border border-amber-200 text-amber-800 text-xs px-4 py-2 rounded-full">{message.content}</div>
    </div>
  );

  return (
    <div className={`flex gap-3 ${isCustomer ? '' : 'flex-row-reverse'}`}>
      <div className={`w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-xs font-bold ${isCustomer ? 'bg-slate-200 text-slate-600' : isAI ? 'bg-gradient-to-br from-brand-400 to-purple-500 text-white' : 'bg-brand-100 text-brand-700'}`}>
        {isCustomer ? getInitials(message.sender_name) : isAI ? '✦' : getInitials(message.sender_name)}
      </div>
      <div className={`max-w-lg flex flex-col gap-1 ${isCustomer ? '' : 'items-end'}`}>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-medium text-slate-600">{message.sender_name}</span>
          {isInternal && <span className="badge bg-amber-100 text-amber-700">Note interne</span>}
          {isAI && <span className="badge bg-brand-100 text-brand-600">✦ IA</span>}
          {message.ai_edited && <span className="badge bg-slate-100 text-slate-500">Modifié</span>}
          <span>{formatTime(message.created_at)}</span>
        </div>
        <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${isCustomer ? 'bg-white border border-slate-200 text-slate-800 rounded-tl-sm' : isInternal ? 'bg-amber-50 border border-amber-200 text-amber-900 rounded-tr-sm' : 'bg-brand-500 text-white rounded-tr-sm'}`}>
          {message.content}
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-xs text-slate-400">{label}</span>
      <span className="text-xs text-slate-700 font-medium text-right">{value}</span>
    </div>
  );
}
