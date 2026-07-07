import { useState, useEffect } from 'react';
import { authAPI, dashboardAPI } from '../services/api.js';
import { Users, Sparkles, CheckCircle2, Clock, Loader2, RefreshCw, Plus, Edit3, ToggleLeft, ToggleRight, X, Eye, EyeOff } from 'lucide-react';

export default function AgentsPage() {
  const [agents, setAgents] = useState([]);
  const [stats, setStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editAgent, setEditAgent] = useState(null);
  const [form, setForm] = useState({ full_name: '', email: '', password: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [showPw, setShowPw] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [ar, sr] = await Promise.all([authAPI.listAgents(), dashboardAPI.agents()]);
      setAgents(ar.data.agents || []);
      setStats(sr.data.agents || []);
    } catch(e) { console.error(e); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const getAgentStats = (id) => stats.find(s => s.agent.id === id);

  const handleSave = async (e) => {
    e.preventDefault(); setError(''); setSaving(true);
    try {
      if (editAgent) {
        const upd = { full_name: form.full_name };
        if (form.password) upd.password = form.password;
        await authAPI.updateAgent(editAgent.id, upd);
      } else {
        await authAPI.createAgent({ full_name: form.full_name, email: form.email, password: form.password });
      }
      setShowForm(false); setEditAgent(null); setForm({ full_name: '', email: '', password: '' });
      await load();
    } catch(err) { setError(err.response?.data?.error || 'Erreur'); }
    finally { setSaving(false); }
  };

  const toggleActive = async (agent) => {
    await authAPI.updateAgent(agent.id, { is_active: !agent.is_active });
    await load();
  };

  const startEdit = (agent) => {
    setEditAgent(agent);
    setForm({ full_name: agent.full_name, email: agent.email, password: '' });
    setShowForm(true);
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Gestion des agents</h1>
            <p className="text-sm text-slate-500 mt-0.5">{agents.filter(a=>a.is_active).length} actifs · {agents.length} total</p>
          </div>
          <div className="flex gap-3">
            <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /></button>
            <button onClick={() => { setEditAgent(null); setForm({ full_name:'',email:'',password:'' }); setShowForm(true); }} className="btn-primary">
              <Plus className="w-4 h-4" />Ajouter agent
            </button>
          </div>
        </div>
      </div>

      {/* Agent form */}
      {showForm && (
        <div className="bg-brand-50 border-b border-brand-100 p-6 flex-shrink-0">
          <div className="max-w-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-slate-900">{editAgent ? 'Modifier l\'agent' : 'Nouvel agent'}</h3>
              <button onClick={() => { setShowForm(false); setEditAgent(null); }} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            {error && <div className="mb-3 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">{error}</div>}
            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Nom complet *</label>
                  <input className="input" value={form.full_name} onChange={e => setForm(f=>({...f,full_name:e.target.value}))} required />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Email *</label>
                  <input className="input" type="email" value={form.email} onChange={e => setForm(f=>({...f,email:e.target.value}))} required={!editAgent} disabled={!!editAgent} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">{editAgent ? 'Nouveau mot de passe (laisser vide = inchangé)' : 'Mot de passe *'}</label>
                <div className="relative">
                  <input className="input pr-10" type={showPw?'text':'password'} value={form.password} onChange={e => setForm(f=>({...f,password:e.target.value}))} required={!editAgent} placeholder={editAgent?'Nouveau mot de passe...':''} />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{showPw?<EyeOff className="w-4 h-4"/>:<Eye className="w-4 h-4"/>}</button>
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => { setShowForm(false); setEditAgent(null); }} className="btn-secondary">Annuler</button>
                <button type="submit" disabled={saving} className="btn-primary">{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}{editAgent ? 'Modifier' : 'Créer'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center h-40"><Loader2 className="w-6 h-6 animate-spin text-brand-500" /></div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {agents.map(agent => {
              const s = getAgentStats(agent.id);
              return (
                <div key={agent.id} className={`card p-5 ${!agent.is_active ? 'opacity-60' : ''}`}>
                  <div className="flex items-center gap-3 mb-4">
                    <div className={`w-11 h-11 rounded-full flex items-center justify-center text-white font-bold text-sm ${agent.is_active ? 'bg-gradient-to-br from-brand-400 to-brand-600' : 'bg-slate-300'}`}>
                      {agent.full_name.split(' ').map(n=>n[0]).join('').slice(0,2)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-slate-900 text-sm">{agent.full_name}</div>
                      <div className="text-xs text-slate-400">{agent.email}</div>
                    </div>
                    <span className={`badge text-xs ${agent.is_active ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>{agent.is_active ? 'Actif' : 'Inactif'}</span>
                  </div>

                  {s && (
                    <div className="grid grid-cols-2 gap-2 mb-4">
                      {[['Assignés', s.tickets_assigned, 'text-slate-700'],['Résolus', s.tickets_resolved, 'text-green-600'],['Adoption IA', `${s.ai_adoption_rate}%`, 'text-brand-600'],['Tps réponse', s.avg_response_time_min ? `${s.avg_response_time_min}m` : '—', 'text-amber-600']].map(([l,v,c]) => (
                        <div key={l} className="bg-slate-50 rounded-lg p-2.5">
                          <div className={`text-lg font-bold ${c}`}>{v}</div>
                          <div className="text-xs text-slate-400">{l}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {s && s.tickets_assigned > 0 && (
                    <div className="mb-4">
                      <div className="flex justify-between text-xs text-slate-500 mb-1"><span>Taux de résolution</span><span className={`font-medium ${s.resolution_rate>=70?'text-green-600':s.resolution_rate>=40?'text-yellow-600':'text-red-600'}`}>{s.resolution_rate}%</span></div>
                      <div className="h-1.5 bg-slate-100 rounded-full"><div className={`h-full rounded-full ${s.resolution_rate>=70?'bg-green-400':s.resolution_rate>=40?'bg-yellow-400':'bg-red-400'}`} style={{width:`${s.resolution_rate}%`}} /></div>
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <button onClick={() => startEdit(agent)} className="btn-ghost text-xs py-1.5 flex-1 justify-center"><Edit3 className="w-3.5 h-3.5" />Modifier</button>
                    <button onClick={() => toggleActive(agent)} className={`btn-ghost text-xs py-1.5 flex-1 justify-center ${agent.is_active ? 'text-red-600 hover:bg-red-50' : 'text-green-600 hover:bg-green-50'}`}>
                      {agent.is_active ? <><ToggleRight className="w-3.5 h-3.5" />Désactiver</> : <><ToggleLeft className="w-3.5 h-3.5" />Activer</>}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
