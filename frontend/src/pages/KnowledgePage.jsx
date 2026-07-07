import { useState, useEffect } from 'react';
import { dashboardAPI } from '../services/api.js';
import { BookOpen, Plus, Search, Loader2, RefreshCw, X, Check } from 'lucide-react';
import { CATEGORY_CONFIG, formatDate } from '../utils.js';

export default function KnowledgePage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: '', content: '', category: 'information', language: 'fr' });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = async () => { setLoading(true); try { const r = await dashboardAPI.kb(); setEntries(r.data.entries||[]); } finally { setLoading(false); } };
  useEffect(() => { load(); }, []);

  const filtered = entries.filter(e => !search || e.title.toLowerCase().includes(search.toLowerCase()) || e.content.toLowerCase().includes(search.toLowerCase()));

  const handleSave = async (e) => {
    e.preventDefault(); setSaving(true);
    try { await dashboardAPI.addKB(form); setSaved(true); setForm({title:'',content:'',category:'information',language:'fr'}); setShowForm(false); await load(); setTimeout(()=>setSaved(false),2000); }
    catch(err) { console.error(err); } finally { setSaving(false); }
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex-shrink-0">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Base de connaissances</h1>
            <p className="text-sm text-slate-500 mt-0.5">{entries.length} articles · Utilisés par l'IA pour générer les réponses (RAG)</p>
          </div>
          <div className="flex gap-3">
            <button onClick={load} className="btn-ghost"><RefreshCw className="w-4 h-4" /></button>
            <button onClick={() => setShowForm(true)} className="btn-primary"><Plus className="w-4 h-4" />Ajouter article</button>
          </div>
        </div>
      </div>

      {showForm && (
        <div className="bg-brand-50 border-b border-brand-100 p-6 flex-shrink-0">
          <div className="max-w-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-slate-900">Nouvel article</h3>
              <button onClick={() => setShowForm(false)} className="text-slate-400 hover:text-slate-600"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSave} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Catégorie</label>
                  <select className="input text-sm" value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}>
                    {Object.entries(CATEGORY_CONFIG).map(([k,v])=><option key={k} value={k}>{v.emoji} {v.label}</option>)}
                  </select>
                </div>
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Langue</label>
                  <select className="input text-sm" value={form.language} onChange={e=>setForm(f=>({...f,language:e.target.value}))}>
                    <option value="fr">🇫🇷 Français</option>
                    <option value="en">🇬🇧 English</option>
                    <option value="ar">🇹🇳 العربية</option>
                  </select>
                </div>
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-slate-600 mb-1">Titre *</label>
                  <input className="input text-sm" value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} required placeholder="Titre de l'article" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Contenu *</label>
                <textarea className="input resize-none text-sm" rows={4} value={form.content} onChange={e=>setForm(f=>({...f,content:e.target.value}))} required placeholder="Contenu utilisé par l'IA pour répondre aux clients..." />
              </div>
              <div className="flex justify-end gap-3">
                <button type="button" onClick={() => setShowForm(false)} className="btn-secondary">Annuler</button>
                <button type="submit" disabled={saving} className="btn-primary">{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}Ajouter</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {saved && <div className="bg-green-50 border-b border-green-100 px-6 py-2 flex items-center gap-2 text-green-700 text-sm flex-shrink-0"><Check className="w-4 h-4" />Article ajouté.</div>}

      <div className="bg-white border-b border-slate-100 px-6 py-3 flex-shrink-0">
        <div className="relative max-w-sm"><Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" /><input className="input pl-9 text-sm py-1.5" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Rechercher..." /></div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {loading ? <div className="flex items-center justify-center h-40"><Loader2 className="w-6 h-6 animate-spin text-brand-500" /></div>
        : filtered.length === 0 ? (
          <div className="text-center text-slate-400 py-20"><BookOpen className="w-12 h-12 mx-auto mb-3 opacity-40" /><p className="font-medium">Aucun article trouvé</p></div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map(entry => {
              const cat = CATEGORY_CONFIG[entry.category]||CATEGORY_CONFIG.other;
              return (
                <div key={entry.id} className="card p-5 hover:border-brand-200 transition-colors">
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2"><span className="text-base">{cat.emoji}</span><h3 className="font-medium text-slate-900 text-sm leading-tight">{entry.title}</h3></div>
                    <span className="badge bg-slate-100 text-slate-500 flex-shrink-0 text-xs">{entry.language==='fr'?'🇫🇷':entry.language==='ar'?'🇹🇳':'🇬🇧'}</span>
                  </div>
                  <p className="text-xs text-slate-500 leading-relaxed line-clamp-4">{entry.content}</p>
                  <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
                    <span className={`badge ${cat.color} text-xs`}>{cat.label}</span>
                    <span className="text-xs text-slate-400">{formatDate(entry.created_at)}</span>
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
