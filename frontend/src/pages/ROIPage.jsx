import { useState, useEffect } from 'react';
import { dashboardAPI, aiAPI } from '../services/api.js';
import { TrendingUp, Clock, DollarSign, Sparkles, Users, CheckCircle2, Loader2, RefreshCw, BarChart2, Zap } from 'lucide-react';

export default function ROIPage() {
  const [roi, setRoi] = useState(null);
  const [aiStats, setAiStats] = useState(null);
  const [agentStats, setAgentStats] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [r, a, ag] = await Promise.all([dashboardAPI.roi(), aiAPI.stats(), dashboardAPI.agents()]);
      setRoi(r.data); setAiStats(a.data); setAgentStats(ag.data.agents || []);
    } catch(e) { console.error(e); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  if (loading) return <div className="flex-1 flex items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-brand-500" /></div>;

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
        <div>
          <h1 className="text-xl font-bold text-slate-900">ROI & Analytics</h1>
          <p className="text-sm text-slate-500 mt-0.5">Impact mesurable de l'IA sur vos opérations</p>
        </div>
        <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /></button>
      </div>

      <div className="p-6 space-y-6">
        {/* Hero ROI stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="card p-6 bg-gradient-to-br from-brand-500 to-brand-700 border-0 text-white">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center"><Clock className="w-5 h-5" /></div>
              <span className="font-medium text-brand-100">Temps économisé</span>
            </div>
            <div className="text-4xl font-bold mb-1">{roi?.time_saved_hours}h</div>
            <div className="text-brand-200 text-sm">{roi?.time_saved_min} minutes · {roi?.ai_assisted_responses} réponses IA</div>
          </div>
          <div className="card p-6 bg-gradient-to-br from-green-500 to-emerald-600 border-0 text-white">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center"><DollarSign className="w-5 h-5" /></div>
              <span className="font-medium text-green-100">Coût économisé</span>
            </div>
            <div className="text-4xl font-bold mb-1">€{roi?.cost_saved_eur}</div>
            <div className="text-green-200 text-sm">À €0.50/min · base démo</div>
          </div>
          <div className="card p-6 bg-gradient-to-br from-purple-500 to-violet-600 border-0 text-white">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center"><Zap className="w-5 h-5" /></div>
              <span className="font-medium text-purple-100">Gain d'efficacité</span>
            </div>
            <div className="text-4xl font-bold mb-1">{roi?.efficiency_gain_pct}%</div>
            <div className="text-purple-200 text-sm">{roi?.avg_handle_time_without_min}m → {roi?.avg_handle_time_with_ai_min}m par ticket</div>
          </div>
        </div>

        {/* KPI grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            ['Tickets total', roi?.total_tickets, <Ticket className="w-5 h-5 text-blue-500"/>, 'bg-blue-50'],
            ['Taux résolution', `${roi?.resolution_rate}%`, <CheckCircle2 className="w-5 h-5 text-green-500"/>, 'bg-green-50'],
            ['Adoption IA', `${roi?.ai_adoption_rate}%`, <Sparkles className="w-5 h-5 text-brand-500"/>, 'bg-brand-50'],
            ['Suggestions générées', aiStats?.total_suggestions, <BarChart2 className="w-5 h-5 text-purple-500"/>, 'bg-purple-50'],
          ].map(([label, value, icon, bg]) => (
            <div key={label} className="card p-5">
              <div className={`w-9 h-9 ${bg} rounded-lg flex items-center justify-center mb-3`}>{icon}</div>
              <div className="text-2xl font-bold text-slate-900">{value}</div>
              <div className="text-sm text-slate-500 mt-0.5">{label}</div>
            </div>
          ))}
        </div>

        {/* AI breakdown */}
        {aiStats && (
          <div className="card p-5">
            <h2 className="font-semibold text-slate-900 mb-4 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-brand-500" />Performance détaillée de l'IA
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                {[
                  ['Envoyées sans modification', aiStats.sent_as_is, aiStats.total_suggestions, 'bg-green-400'],
                  ['Modifiées puis envoyées', aiStats.edited_then_sent, aiStats.total_suggestions, 'bg-blue-400'],
                  ['Rejetées par l\'agent', aiStats.discarded, aiStats.total_suggestions, 'bg-slate-300'],
                ].map(([label, val, total, color]) => (
                  <div key={label}>
                    <div className="flex justify-between text-sm mb-1.5">
                      <span className="text-slate-600">{label}</span>
                      <span className="font-medium text-slate-900">{val} <span className="text-slate-400 font-normal">({total>0?Math.round((val/total)*100):0}%)</span></span>
                    </div>
                    <div className="h-2 bg-slate-100 rounded-full"><div className={`h-full ${color} rounded-full`} style={{width:`${total>0?(val/total)*100:0}%`}} /></div>
                  </div>
                ))}
              </div>
              <div className="flex flex-col items-center justify-center">
                <div className="text-center">
                  <div className="text-6xl font-bold text-brand-600">{aiStats.adoption_rate}%</div>
                  <div className="text-slate-500 mt-2">Taux d'adoption IA global</div>
                  <div className="text-xs text-slate-400 mt-1">Suggestions utilisées / total générées</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Agent comparison */}
        {agentStats.length > 0 && (
          <div className="card p-5">
            <h2 className="font-semibold text-slate-900 mb-4 flex items-center gap-2"><Users className="w-5 h-5 text-slate-500" />Performance par agent</h2>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead><tr className="border-b border-slate-100">{['Agent','Assignés','Résolus','Résolution','Tps réponse','Adoption IA','Temps économisé'].map(h=><th key={h} className="text-left text-xs font-medium text-slate-400 pb-3 pr-4 whitespace-nowrap">{h}</th>)}</tr></thead>
                <tbody className="divide-y divide-slate-50">
                  {agentStats.map(({agent,tickets_assigned,tickets_resolved,resolution_rate,avg_response_time_min,ai_adoption_rate,time_saved_min}) => (
                    <tr key={agent.id} className="hover:bg-slate-50">
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 text-xs font-bold flex items-center justify-center">{agent.full_name.split(' ').map(n=>n[0]).join('').slice(0,2)}</div>
                          <span className="text-sm font-medium text-slate-800">{agent.full_name}</span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-sm text-slate-600">{tickets_assigned}</td>
                      <td className="py-3 pr-4 text-sm text-slate-600">{tickets_resolved}</td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full"><div className={`h-full rounded-full ${resolution_rate>=70?'bg-green-400':resolution_rate>=40?'bg-yellow-400':'bg-red-400'}`} style={{width:`${resolution_rate}%`}} /></div>
                          <span className="text-sm font-medium">{resolution_rate}%</span>
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-sm text-slate-600">{avg_response_time_min?`${avg_response_time_min}m`:'—'}</td>
                      <td className="py-3 pr-4"><span className={`badge text-xs ${ai_adoption_rate>=50?'bg-brand-50 text-brand-600':'bg-slate-100 text-slate-500'}`}>{ai_adoption_rate}%</span></td>
                      <td className="py-3 text-sm text-green-600 font-medium">{time_saved_min} min</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* SaaS pricing value prop */}
        <div className="card p-6 bg-gradient-to-r from-slate-50 to-brand-50 border-brand-100">
          <h2 className="font-semibold text-slate-900 mb-3">💡 Valeur mensuelle estimée pour vos clients</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
            {[['Plan Starter (5 agents)', '~2 000 réponses IA/mois', '~266 heures économisées', '~€8 000 valeur'],['Plan Growth (20 agents)', '~10 000 réponses IA/mois', '~1 333 heures économisées', '~€40 000 valeur'],['Plan Scale (illimité)', 'Illimité', '4x+ productivité agent', 'ROI x100']].map(([plan,...items]) => (
              <div key={plan} className="bg-white rounded-xl p-4 border border-brand-100">
                <div className="font-semibold text-brand-700 mb-2">{plan}</div>
                {items.map(item => <div key={item} className="text-slate-600 text-xs mb-1">· {item}</div>)}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Inline Ticket icon to avoid import issue
function Ticket({ className }) {
  return <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" /></svg>;
}
