import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import Layout from './components/layout/Layout.jsx';
import LoginPage from './pages/LoginPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import TicketsPage from './pages/TicketsPage.jsx';
import TicketDetailPage from './pages/TicketDetailPage.jsx';
import AgentsPage from './pages/AgentsPage.jsx';
import KnowledgePage from './pages/KnowledgePage.jsx';
import EmailInboxPage from './pages/EmailInboxPage.jsx';
import AdminReviewPage from './pages/AdminReviewPage.jsx';
import ROIPage from './pages/ROIPage.jsx';
import { Loader2 } from 'lucide-react';

function Guard({ children, adminOnly = false }) {
  const { user, loading } = useAuth();
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <Loader2 className="w-8 h-8 animate-spin text-brand-500" />
    </div>
  );
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== 'admin') return <Navigate to="/tickets" replace />;
  return children;
}

function AppRoutes() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<Guard><Layout /></Guard>}>
        <Route index element={<Navigate to={user?.role === 'admin' ? '/dashboard' : '/tickets'} replace />} />
        <Route path="dashboard"  element={<Guard adminOnly><DashboardPage /></Guard>} />
        <Route path="inbox"      element={<Guard adminOnly><EmailInboxPage /></Guard>} />
        <Route path="review"     element={<Guard adminOnly><AdminReviewPage /></Guard>} />
        <Route path="tickets"    element={<TicketsPage />} />
        <Route path="tickets/:id" element={<TicketDetailPage />} />
        <Route path="agents"     element={<Guard adminOnly><AgentsPage /></Guard>} />
        <Route path="knowledge"  element={<Guard adminOnly><KnowledgePage /></Guard>} />
        <Route path="roi"        element={<Guard adminOnly><ROIPage /></Guard>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
