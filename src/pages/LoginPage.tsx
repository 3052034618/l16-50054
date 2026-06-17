import { useEffect, useState } from 'react';
import { useAuthStore } from '../stores/authStore';
import { Navigate, useNavigate } from 'react-router-dom';
import { Shield, Lock, UserCircle2 } from 'lucide-react';

export default function LoginPage() {
  const { login, token } = useAuthStore();
  const navigate = useNavigate();
  const [username, setUsername] = useState('reviewer1');
  const [password, setPassword] = useState('123456');
  const [role, setRole] = useState<'REVIEWER' | 'ADMIN'>('REVIEWER');
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (token) {
      navigate('/dashboard', { replace: true });
    }
  }, [token, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setLoading(true);
    try {
      await login(username.trim(), password, role);
      navigate('/dashboard', { replace: true });
    } catch (ex: any) {
      setErr(ex.message || '登录失败');
    } finally {
      setLoading(false);
    }
  };

  const preset = (r: 'REVIEWER' | 'ADMIN') => {
    if (r === 'ADMIN') {
      setUsername('admin');
      setPassword('admin123');
    } else {
      setUsername('reviewer1');
      setPassword('123456');
    }
    setRole(r);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 flex items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute inset-0 opacity-20 pointer-events-none">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-indigo-500 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-cyan-500 rounded-full blur-3xl" />
      </div>
      <div className="relative w-full max-w-md">
        <div className="bg-white/95 backdrop-blur rounded-2xl shadow-2xl p-8 border border-white/20">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-600 to-blue-700 flex items-center justify-center shadow-lg shadow-indigo-500/30 mb-4">
              <Shield className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">内容审核系统</h1>
            <p className="text-sm text-slate-500 mt-1">Content Moderation Platform</p>
          </div>

          <div className="grid grid-cols-2 gap-2 mb-6 bg-slate-100 p-1 rounded-lg">
            <button
              onClick={() => preset('REVIEWER')}
              className={`px-4 py-2.5 rounded-md text-sm font-medium transition-all ${
                role === 'REVIEWER'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <span className="flex items-center justify-center gap-1.5">
                <UserCircle2 className="w-4 h-4" />
                审核员
              </span>
            </button>
            <button
              onClick={() => preset('ADMIN')}
              className={`px-4 py-2.5 rounded-md text-sm font-medium transition-all ${
                role === 'ADMIN'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <span className="flex items-center justify-center gap-1.5">
                <Lock className="w-4 h-4" />
                管理员
              </span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">账号</label>
              <input
                value={username}
                onChange={e => setUsername(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                placeholder="请输入账号"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">密码</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition"
                placeholder="请输入密码"
                required
              />
            </div>
            {err && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2 rounded-lg">
                {err}
              </div>
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white rounded-lg font-medium shadow-lg shadow-indigo-500/30 disabled:opacity-60 transition-all active:scale-[0.98]"
            >
              {loading ? '登录中…' : '登 录'}
            </button>
          </form>

          <div className="mt-6 pt-6 border-t border-slate-100 text-xs text-slate-400 space-y-1">
            <div className="flex justify-between"><span>审核员测试账号</span><code className="text-slate-500">reviewer1 / 123456</code></div>
            <div className="flex justify-between"><span>管理员测试账号</span><code className="text-slate-500">admin / admin123</code></div>
          </div>
        </div>
      </div>
    </div>
  );
}
