import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { getInitials } from '../../utils.js';
import { Zap, LayoutDashboard, Ticket, BookOpen, Users, LogOut, TrendingUp, Mail, ClipboardList } from 'lucide-react';

export default function Layout() {
  const { user, company, logout } = useAuth();
  const isAdmin = user?.role === 'admin';

  const nav = [
    ...(isAdmin ? [
      { to: '/dashboard', icon: LayoutDashboard, label: 'Tableau de bord' },
      { to: '/inbox', icon: Mail, label: 'File Email', badge: 'new' },
      { to: '/review', icon: ClipboardList, label: 'Revue Admin' },
    ] : []),
    { to: '/tickets', icon: Ticket, label: isAdmin ? 'Tous les tickets' : 'Mes tickets' },
    ...(isAdmin ? [
      { to: '/agents', icon: Users, label: 'Agents' },
      { to: '/knowledge', icon: BookOpen, label: 'Base de connais.' },
      { to: '/roi', icon: TrendingUp, label: 'ROI & Analytics' },
    ] : []),
  ];

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <aside className="w-56 bg-white border-r border-slate-200 flex flex-col flex-shrink-0">
        <div className="px-4 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center flex-shrink-0">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <div className="min-w-0">
              <div className="font-bold text-slate-900 text-sm">AgentIQ</div>
              <div className="text-xs text-slate-400 truncate">{company?.name}</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
          {nav.map(({ to, icon: Icon, label }) => (
            <NavLink key={to} to={to} className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${isActive ? 'bg-brand-50 text-brand-700 font-medium' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`
            }>
              <Icon className="w-4 h-4 flex-shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 border-t border-slate-100">
          <div className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-slate-50 group cursor-pointer">
            <div className="w-8 h-8 rounded-full bg-brand-100 flex items-center justify-center text-brand-700 text-xs font-bold flex-shrink-0">
              {getInitials(user?.full_name)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-slate-900 truncate">{user?.full_name}</div>
              <div className="text-xs text-slate-400 capitalize">{user?.role === 'admin' ? 'Administrateur' : 'Agent'}</div>
            </div>
            <button onClick={logout} className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-red-500" title="Déconnexion">
              <LogOut className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>
      <main className="flex-1 overflow-hidden flex flex-col min-w-0">
        <Outlet />
      </main>
    </div>
  );
}
