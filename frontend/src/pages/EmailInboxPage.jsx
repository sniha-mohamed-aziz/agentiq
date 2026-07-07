import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ticketsAPI } from '../services/api.js';
import { Mail, Sparkles, Loader2, RefreshCw, Clock, Check } from 'lucide-react';
import { timeAgo } from '../utils.js';

export default function EmailInboxPage() {
  const [queue, setQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState({});
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try { const r = await ticketsAPI.emailQueue(); setQueue(r.data.queue || []); }
    catch(e) { console.error(e); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const process = async (emailId) => {
    setProcessing(p => ({ ...p, [emailId]: true }));
    try {
      const r = await ticketsAPI.processEmail(emailId);
      navigate(`/tickets/${r.data.ticket.id}`);
    } catch(e) {
      alert('Erreur lors du traitement de l\'email');
      setProcessing(p => ({ ...p, [emailId]: false }));
    }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">File d'emails</h1>
            <p className="text-sm text-slate-500 mt-0.5">{queue.length} email(s) non traité(s)</p>
          </div>
          <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center h-40"><Loader2 className="w-6 h-6 animate-spin text-brand-500" /></div>
        ) : queue.length === 0 ? (
          <div className="text-center py-20 text-slate-400">
            <Check className="w-12 h-12 mx-auto mb-3 text-green-400 opacity-60" />
            <p className="font-medium">File vide — tous les emails sont traités</p>
          </div>
        ) : (
          <div className="space-y-3 max-w-3xl">
            {/* Architecture note */}
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-800">
              <strong>Architecture Email:</strong> En production, cette file est alimentée automatiquement via IMAP polling (Gmail/Outlook) toutes les 2 minutes. L'IA analyse chaque email et crée un ticket en attente de validation admin.
            </div>

            {queue.map(email => (
              <div key={email.id} className="card p-5 hover:border-brand-200 transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-sky-100 flex items-center justify-center flex-shrink-0">
                      <Mail className="w-5 h-5 text-sky-600" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-semibold text-slate-900 text-sm">{email.from_name}</span>
                        <span className="text-xs text-slate-400">&lt;{email.from_email}&gt;</span>
                      </div>
                      <p className="font-medium text-slate-800 text-sm mb-1">{email.subject}</p>
                      <p className="text-xs text-slate-500 line-clamp-2">{email.body}</p>
                      <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-400">
                        <Clock className="w-3 h-3" />
                        {timeAgo(email.received_at)}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => process(email.id)}
                    disabled={processing[email.id]}
                    className="btn-primary flex-shrink-0 text-xs py-2"
                  >
                    {processing[email.id]
                      ? <><Loader2 className="w-3.5 h-3.5 animate-spin" />Traitement IA...</>
                      : <><Sparkles className="w-3.5 h-3.5" />Traiter avec IA</>
                    }
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
