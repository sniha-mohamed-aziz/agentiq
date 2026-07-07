import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Zap, Eye, EyeOff, AlertCircle } from 'lucide-react';

export default function LoginPage() {
  const [email, setEmail] = useState('admin@demo.com');
  const [password, setPassword] = useState('password');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      const { user } = await login(email, password);
      navigate(user.role === 'admin' ? '/dashboard' : '/tickets');
    } catch (err) { setError(err.response?.data?.error || 'Identifiants incorrects'); }
    finally { setLoading(false); }
  };

  const quick = (r) => {
    const c = { admin: ['admin@demo.com', 'password'], agent: ['agent@demo.com', 'password'], agent2: ['agent2@demo.com', 'password'] };
    setEmail(c[r][0]); setPassword(c[r][1]);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-brand-900 to-slate-900 flex items-center justify-center p-4">
      <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'linear-gradient(#3b5bdb 1px, transparent 1px), linear-gradient(90deg, #3b5bdb 1px, transparent 1px)', backgroundSize: '40px 40px' }} />
      <div className="relative w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-brand-500 rounded-2xl mb-4 shadow-lg shadow-brand-500/30">
            <Zap className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white">AgentIQ</h1>
          <p className="text-slate-400 mt-1 text-sm">Back Office AI Platform — Tunisie & France</p>
        </div>
        <div className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-2xl p-8 shadow-2xl">
          <h2 className="text-xl font-semibold text-white mb-6">Connexion</h2>
          {error && <div className="flex items-center gap-2 p-3 bg-red-500/20 border border-red-400/30 rounded-lg mb-5 text-red-300 text-sm"><AlertCircle className="w-4 h-4" />{error}</div>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} required className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-lg text-white placeholder-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" placeholder="email@demo.com" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">Mot de passe</label>
              <div className="relative">
                <input type={showPw ? 'text' : 'password'} value={password} onChange={e => setPassword(e.target.value)} required className="w-full px-4 py-2.5 bg-white/10 border border-white/20 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 pr-10" />
                <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
              </div>
            </div>
            <button type="submit" disabled={loading} className="w-full py-2.5 bg-brand-500 hover:bg-brand-600 text-white font-medium rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mt-2">
              {loading ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Connexion...</> : 'Se connecter'}
            </button>
          </form>
          <div className="mt-6 pt-5 border-t border-white/10">
            <p className="text-xs text-slate-400 text-center mb-3">Comptes démo (mot de passe: password)</p>
            <div className="grid grid-cols-3 gap-2">
              {[['admin','Admin','from-amber-500/20 to-amber-600/20 border-amber-400/30 text-amber-300'],['agent','Agent','from-blue-500/20 to-blue-600/20 border-blue-400/30 text-blue-300'],['agent2','Agent 2','from-green-500/20 to-green-600/20 border-green-400/30 text-green-300']].map(([role,label,cls]) => (
                <button key={role} onClick={() => quick(role)} className={`py-2 text-xs font-medium rounded-lg bg-gradient-to-b ${cls} border transition-all hover:scale-105`}>{label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
