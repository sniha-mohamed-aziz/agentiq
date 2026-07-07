import { useState } from 'react';
import { ticketsAPI } from '../services/api.js';
import { X, Loader2 } from 'lucide-react';

export default function NewTicketModal({ onClose, onCreated }) {
  const [form, setForm] = useState({ subject:'', customer_name:'', customer_email:'', customer_phone:'', channel:'email', content:'' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const set = f => e => setForm(p=>({...p,[f]:e.target.value}));

  const handleSubmit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true);
    try { await ticketsAPI.create(form); onCreated(); }
    catch(err) { setError(err.response?.data?.error||'Erreur'); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <h2 className="font-semibold text-slate-900">Nouveau ticket (manuel)</h2>
          <button onClick={onClose} className="btn-ghost p-1.5"><X className="w-4 h-4" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Nom client *</label><input className="input" value={form.customer_name} onChange={set('customer_name')} required placeholder="Mohamed Gharbi" /></div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Email client</label><input className="input" type="email" value={form.customer_email} onChange={set('customer_email')} placeholder="client@email.com" /></div>
          </div>
          <div><label className="block text-xs font-medium text-slate-600 mb-1">Sujet *</label><input className="input" value={form.subject} onChange={set('subject')} required placeholder="Objet de la demande..." /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Canal</label>
              <select className="input" value={form.channel} onChange={set('channel')}>
                <option value="email">📧 Email</option><option value="chat">💬 Chat</option>
                <option value="whatsapp">📱 WhatsApp</option><option value="phone">📞 Téléphone</option><option value="manual">✏️ Manuel</option>
              </select>
            </div>
            <div><label className="block text-xs font-medium text-slate-600 mb-1">Téléphone</label><input className="input" value={form.customer_phone} onChange={set('customer_phone')} placeholder="+216 XX XXX XXX" /></div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Message du client</label>
            <textarea className="input resize-none" rows={4} value={form.content} onChange={set('content')} placeholder="Contenu du message..." />
            <p className="text-xs text-slate-400 mt-1">L'IA classifiera automatiquement la priorité et la catégorie.</p>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">Annuler</button>
            <button type="submit" disabled={loading} className="btn-primary">{loading?<><Loader2 className="w-4 h-4 animate-spin"/>Création...</>:'Créer le ticket'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
