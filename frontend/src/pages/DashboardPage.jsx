import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { dashboardAPI, aiAPI } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { STATUS_CONFIG, CATEGORY_CONFIG, timeAgo } from '../utils.js';
import { Ticket, CheckCircle2, AlertTriangle, Sparkles, Clock, RefreshCw, Loader2, ArrowUpRight, Mail, ClipboardCheck, BarChart2, ShieldAlert } from 'lucide-react';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [trends, setTrends] = useState([]);
  const [aiStats, setAiStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const { user, company } = useAuth();
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const [s, t, a] = await Promise.all([dashboardAPI.stats(), dashboardAPI.trends(), aiAPI.stats()]);
      setStats(s.data); setTrends(t.data.trend || []); setAiStats(a.data);
    } catch(e) { console.error(e); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  if (loading) return <div className="flex-1 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-brand-500" /></div>;

  const tMax = Math.max(...trends.map(t => t.total), 1);

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Tableau de bord</h1>
          <p className="text-sm text-slate-500 mt-0.5">Bonjour {user?.full_name?.split(' ')[0]} · {company?.name}</p>
        </div>
        <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /></button>
      </div>

      <div className="p-6 space-y-6">
        {/* Action alerts */}
        {(stats?.pending_admin_approval > 0 || stats?.pending_admin_review > 0 || stats?.new_email > 0) && (
          <div className="space-y-2">
            {stats.new_email > 0 && (
              <div onClick={() => navigate('/inbox')} className="flex items-center gap-3 p-3 bg-sky-50 border border-sky-200 rounded-xl cursor-pointer hover:bg-sky-100 transition-colors">
                <Mail className="w-5 h-5 text-sky-600 flex-shrink-0" />
                <p className="text-sm text-sky-800 font-medium">{stats.new_email} nouvel(s) email(s) à traiter dans la file</p>
                <ArrowUpRight className="w-4 h-4 text-sky-500 ml-auto" />
              </div>
            )}
            {stats.pending_admin_approval > 0 && (
              <div onClick={() => navigate('/review')} className="flex items-center gap-3 p-3 bg-amber-50 border border-amber-200 rounded-xl cursor-pointer hover:bg-amber-100 transition-colors">
                <ClipboardCheck className="w-5 h-5 text-amber-600 flex-shrink-0" />
                <p className="text-sm text-amber-800 font-medium">{stats.pending_admin_approval} ticket(s) en attente de votre approbation</p>
                <ArrowUpRight className="w-4 h-4 text-amber-500 ml-auto" />
              </div>
            )}
            {stats.pending_admin_review > 0 && (
              <div onClick={() => navigate('/review')} className="flex items-center gap-3 p-3 bg-purple-50 border border-purple-200 rounded-xl cursor-pointer hover:bg-purple-100 transition-colors">
                <ShieldAlert className="w-5 h-5 text-purple-600 flex-shrink-0" />
                <p className="text-sm text-purple-800 font-medium">{stats.pending_admin_review} réponse(s) agent en attente de votre revue</p>
                <ArrowUpRight className="w-4 h-4 text-purple-500 ml-auto" />
              </div>
            )}
          </div>
        )}

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KPI icon={Ticket} iconColor="text-blue-500" iconBg="bg-blue-50" label="Tickets actifs" value={(stats?.in_progress||0)+(stats?.assigned||0)} sub="assignés + en cours" />
          <KPI icon={Clock} iconColor="text-amber-500" iconBg="bg-amber-50" label="Revue admin" value={(stats?.pending_admin_approval||0)+(stats?.pending_admin_review||0)} sub="En attente" alert={(stats?.pending_admin_approval||0)+(stats?.pending_admin_review||0)>0} />
          <KPI icon={CheckCircle2} iconColor="text-green-500" iconBg="bg-green-50" label="Résolus aujourd'hui" value={stats?.resolved_today||0} sub="Depuis minuit" />
          <KPI icon={AlertTriangle} iconColor="text-red-500" iconBg="bg-red-50" label="Critiques actifs" value={stats?.critical_active||0} sub="SLA en risque" alert={stats?.critical_active>0} />
        </div>

        {/* AI performance */}
        {aiStats && (
          <div className="card p-5">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-brand-500 to-purple-500 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <h2 className="font-semibold text-slate-900">Performance IA</h2>
              <span className="badge bg-brand-50 text-brand-600 ml-auto">{aiStats.adoption_rate}% adoption</span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[['Suggestions générées', aiStats.total_suggestions, 'text-slate-700'],['Envoyées directement', aiStats.sent_as_is, 'text-green-600'],['Modifiées', aiStats.edited_then_sent, 'text-blue-600'],['Temps économisé', `${aiStats.time_saved_min} min`, 'text-brand-600']].map(([l,v,c])=>(
                <div key={l} className="bg-slate-50 rounded-xl p-4"><div className={`text-2xl font-bold ${c}`}>{v}</div><div className="text-xs text-slate-500 mt-1">{l}</div></div>
              ))}
            </div>
            {aiStats.total_suggestions > 0 && (
              <div className="mt-4">
                <div className="flex justify-between text-xs text-slate-500 mb-1"><span>Taux d'adoption</span><span className="text-brand-600 font-medium">{aiStats.adoption_rate}%</span></div>
                <div className="h-2 bg-slate-100 rounded-full"><div className="h-full bg-gradient-to-r from-brand-500 to-purple-500 rounded-full" style={{width:`${aiStats.adoption_rate}%`}} /></div>
              </div>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Trend bar chart */}
          <div className="card p-5 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-slate-900">Volume tickets — 7 jours</h2>
              <BarChart2 className="w-4 h-4 text-slate-400" />
            </div>
            <div className="flex items-end gap-2 h-32">
              {trends.map((d,i) => (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full flex flex-col justify-end" style={{height:'96px'}}>
                    <div className="w-full bg-brand-500 rounded-t-sm" style={{height:`${(d.total/tMax)*96}px`, minHeight: d.total>0?'4px':'0'}} title={`${d.total} tickets`} />
                  </div>
                  <span className="text-xs text-slate-400">{new Date(d.date).toLocaleDateString('fr-FR',{weekday:'short'})}</span>
                  <span className="text-xs font-medium text-slate-600">{d.total}</span>
                </div>
              ))}
            </div>
          </div>

          {/* By category */}
          <div className="card p-5">
            <h2 className="font-semibold text-slate-900 mb-4">Par catégorie</h2>
            <div className="space-y-2.5">
              {stats?.tickets_by_category && Object.entries(stats.tickets_by_category).sort((a,b)=>b[1]-a[1]).map(([cat,count]) => {
                const cfg = CATEGORY_CONFIG[cat]||CATEGORY_CONFIG.other;
                const pct = Math.round((count/stats.total_tickets)*100);
                return (<div key={cat}><div className="flex items-center justify-between text-sm mb-1"><span>{cfg.emoji} {cfg.label}</span><span className="font-medium">{count}</span></div><div className="h-1.5 bg-slate-100 rounded-full"><div className="h-full bg-brand-400 rounded-full" style={{width:`${pct}%`}} /></div></div>);
              })}
            </div>
          </div>
        </div>

        {/* Recent tickets */}
        {stats?.recent_tickets?.length > 0 && (
          <div className="card p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-slate-900">Tickets récents</h2>
              <button onClick={() => navigate('/tickets')} className="text-sm text-brand-600 font-medium flex items-center gap-1">Voir tous <ArrowUpRight className="w-3.5 h-3.5" /></button>
            </div>
            <div className="space-y-2">
              {stats.recent_tickets.map(t => (
                <div key={t.id} onClick={() => navigate(`/tickets/${t.id}`)} className="flex items-center gap-3 p-3 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors">
                  <div className="flex-1 min-w-0"><p className="text-sm font-medium text-slate-800 truncate">{t.subject}</p><p className="text-xs text-slate-400">{t.customer_name} · {timeAgo(t.created_at)}</p></div>
                  <span className={`badge ${STATUS_CONFIG[t.status]?.color} text-xs flex-shrink-0`}>{STATUS_CONFIG[t.status]?.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function KPI({ icon: Icon, iconColor, iconBg, label, value, sub, alert }) {
  return (
    <div className={`card p-5 ${alert ? 'border-red-200 bg-red-50/30' : ''}`}>
      <div className="flex items-start justify-between">
        <div className={`w-9 h-9 rounded-lg ${iconBg} flex items-center justify-center`}><Icon className={`w-5 h-5 ${iconColor}`} /></div>
        {alert && <span className="w-2 h-2 rounded-full bg-red-500 mt-1" />}
      </div>
      <div className="mt-3">
        <div className="text-3xl font-bold text-slate-900">{value}</div>
        <div className="text-sm font-medium text-slate-700 mt-0.5">{label}</div>
        <div className="text-xs text-slate-400 mt-0.5">{sub}</div>
      </div>
    </div>
  );
}
