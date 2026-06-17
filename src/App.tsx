import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import LoginPage from './pages/LoginPage';
import AppLayout from './components/AppLayout';
import DashboardPage from './pages/DashboardPage';
import ReviewWorkbench from './pages/ReviewWorkbench';
import StatisticsPage from './pages/StatisticsPage';
import AuditRecordsPage from './pages/AuditRecordsPage';
import ConfigPage from './pages/ConfigPage';
import { useAuthStore } from './stores/authStore';
import { ShieldAlert } from 'lucide-react';

function AuthGuard({ children, requireAdmin = false }: { children: JSX.Element; requireAdmin?: boolean }) {
  const { token, user, init, isAdmin } = useAuthStore();
  const nav = useNavigate();

  useEffect(() => {
    if (token) init();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!token) return <Navigate to="/login" replace />;
  if (requireAdmin && user && !isAdmin()) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl p-8 shadow-xl border border-slate-100 max-w-md text-center">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mb-4">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-bold text-slate-900 mb-2">权限不足</h2>
          <p className="text-sm text-slate-500 mb-6">该功能仅管理员可访问，请使用管理员账号登录。</p>
          <button
            onClick={() => nav('/dashboard')}
            className="px-5 py-2 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition"
          >
            返回工作台
          </button>
        </div>
      </div>
    );
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={
            <AuthGuard><DashboardPage /></AuthGuard>
          } />
          <Route path="/review" element={
            <AuthGuard><ReviewWorkbench /></AuthGuard>
          } />
          <Route path="/records" element={
            <AuthGuard><AuditRecordsPage /></AuthGuard>
          } />
          <Route path="/stats" element={
            <AuthGuard requireAdmin><StatisticsPage /></AuthGuard>
          } />
          <Route path="/config" element={
            <AuthGuard requireAdmin><ConfigPage /></AuthGuard>
          } />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
