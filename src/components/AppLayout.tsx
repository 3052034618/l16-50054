import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardCheck,
  BarChart3,
  FileSearch,
  Settings,
  LogOut,
  Shield,
  Bell,
  HelpCircle,
  Keyboard,
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { cn } from '../lib/utils';

interface NavItem {
  to: string;
  label: string;
  icon: any;
  roles: ('REVIEWER' | 'ADMIN')[];
}

const NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: '工作台', icon: LayoutDashboard, roles: ['REVIEWER', 'ADMIN'] },
  { to: '/review', label: '审核中心', icon: ClipboardCheck, roles: ['REVIEWER', 'ADMIN'] },
  { to: '/records', label: '审核记录', icon: FileSearch, roles: ['REVIEWER', 'ADMIN'] },
  { to: '/stats', label: '统计报表', icon: BarChart3, roles: ['ADMIN'] },
  { to: '/config', label: '系统配置', icon: Settings, roles: ['ADMIN'] },
];

export default function AppLayout() {
  const { user, logout, token } = useAuthStore();
  const nav = useNavigate();
  const location = useLocation();
  const [showShortcuts, setShowShortcuts] = useState(false);

  useEffect(() => {
    if (!token) nav('/login', { replace: true });
  }, [token, nav]);

  const visibleItems = NAV_ITEMS.filter(i => !user || i.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <aside className="w-60 bg-gradient-to-b from-slate-900 to-indigo-950 text-white flex flex-col shrink-0 border-r border-slate-800">
        <div className="px-5 py-5 flex items-center gap-3 border-b border-white/10">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-base tracking-tight">内容审核</div>
            <div className="text-[10px] text-indigo-300 uppercase tracking-wider">Moderation System</div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleItems.map(item => {
            const Icon = item.icon;
            const active = location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all group',
                  active
                    ? 'bg-indigo-600/90 text-white shadow-lg shadow-indigo-500/20'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                )}
              >
                <Icon className={cn('w-4.5 h-4.5 w-[18px] h-[18px]', active ? 'text-white' : 'text-slate-400 group-hover:text-indigo-300')} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10 space-y-2">
          <button
            onClick={() => setShowShortcuts(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-xs text-slate-300 hover:bg-white/5 transition"
          >
            <Keyboard className="w-4 h-4" />
            <span>快捷键说明</span>
          </button>
          <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-white/5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-xs font-bold shrink-0">
              {user?.displayName?.slice(0, 1)}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium truncate">{user?.displayName}</div>
              <div className="text-[10px] text-indigo-300">
                {user?.role === 'ADMIN' ? '管理员' : '审核员'}
              </div>
            </div>
            <button
              onClick={() => logout().then(() => nav('/login'))}
              title="退出登录"
              className="p-1.5 rounded hover:bg-white/10 text-slate-400 hover:text-red-400 transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0">
          <div className="text-sm text-slate-500">
            {new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })}
          </div>
          <div className="flex items-center gap-2">
            <button className="p-2 rounded-lg hover:bg-slate-100 text-slate-500 relative">
              <Bell className="w-4.5 h-4.5 w-[18px] h-[18px]" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500" />
            </button>
            <button className="p-2 rounded-lg hover:bg-slate-100 text-slate-500">
              <HelpCircle className="w-4.5 h-4.5 w-[18px] h-[18px]" />
            </button>
          </div>
        </header>
        <div className="flex-1 overflow-auto p-6">
          <Outlet />
        </div>
      </main>

      {showShortcuts && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setShowShortcuts(false)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6" onClick={e => e.stopPropagation()}>
            <h3 className="text-lg font-bold text-slate-900 mb-4">审核中心快捷键</h3>
            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                ['← / A', '上一条内容'],
                ['→ / D', '下一条内容'],
                ['Space / P', '通过当前内容'],
                ['X / R', '拒绝当前内容'],
                ['1-9', '快速选择违规类型'],
                ['Ctrl + Enter', '批量提交选中'],
                ['Esc', '取消当前选择'],
                ['?', '显示此帮助'],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center gap-3 p-2 bg-slate-50 rounded-lg">
                  <kbd className="px-2 py-1 bg-white border border-slate-200 rounded text-xs font-mono text-slate-700 shadow-sm">{k}</kbd>
                  <span className="text-slate-600">{v}</span>
                </div>
              ))}
            </div>
            <button onClick={() => setShowShortcuts(false)} className="mt-6 w-full py-2.5 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition">
              知道了
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
