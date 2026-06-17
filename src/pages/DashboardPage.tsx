import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../utils/api';
import type { StatsOverview } from '../../shared/types.js';
import {
  ClipboardCheck,
  Clock,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  Loader2,
  Plus,
  AlertTriangle,
} from 'lucide-react';
import { useAuthStore } from '../stores/authStore';

function StatCard({
  title, value, unit, trend, trendLabel, icon: Icon, color,
}: {
  title: string; value: number | string; unit?: string;
  trend?: number; trendLabel?: string;
  icon: any; color: string;
}) {
  return (
    <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-100 hover:shadow-md transition">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-slate-500">{title}</p>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-slate-900 tracking-tight">{value}</span>
            {unit && <span className="text-sm text-slate-400">{unit}</span>}
          </div>
          {trend !== undefined && (
            <div className={`mt-2 flex items-center gap-1 text-xs font-medium ${
              trend >= 0 ? 'text-emerald-600' : 'text-red-600'
            }`}>
              {trend >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
              {trend >= 0 ? '+' : ''}{trend} {trendLabel || '环比'}
            </div>
          )}
        </div>
        <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const nav = useNavigate();
  const { user, isAdmin } = useAuthStore();
  const [overview, setOverview] = useState<StatsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [toast, setToast] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      setOverview(await api.statsOverview());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const seedData = async () => {
    setSeeding(true);
    try {
      const res = await api.seedData(40);
      setToast(`已生成 ${res.created} 条模拟数据`);
      setTimeout(() => setToast(''), 2500);
      await load();
    } catch (e: any) {
      setToast(e.message || '生成失败');
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  const submittedDelta = overview ? overview.todaySubmitted - overview.yesterdaySubmitted : 0;
  const reviewedDelta = overview ? overview.todayReviewed - overview.yesterdayReviewed : 0;
  const submittedTrend = overview && overview.yesterdaySubmitted > 0
    ? Math.round((submittedDelta / overview.yesterdaySubmitted) * 100) : 0;
  const reviewedTrend = overview && overview.yesterdayReviewed > 0
    ? Math.round((reviewedDelta / overview.yesterdayReviewed) * 100) : 0;

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-lg shadow-xl text-sm animate-pulse">
          {toast}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            你好，{user?.displayName} 👋
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin() ? '以下是今日整体审核工作概况。' : '专注高效处理，确保每一条内容合规安全。'}
          </p>
        </div>
        <div className="flex gap-2">
          {isAdmin() && (
            <button
              onClick={seedData}
              disabled={seeding}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm rounded-lg shadow-sm transition disabled:opacity-60"
            >
              {seeding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              生成模拟数据
            </button>
          )}
          <button
            onClick={() => nav('/review')}
            className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm rounded-lg shadow-sm transition"
          >
            前往审核中心
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="今日提交量"
          value={overview?.todaySubmitted ?? 0}
          trend={submittedTrend}
          icon={ClipboardCheck}
          color="bg-indigo-50 text-indigo-600"
        />
        <StatCard
          title="今日人工审核"
          value={overview?.todayReviewed ?? 0}
          trend={reviewedTrend}
          icon={CheckCircle2}
          color="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          title="待审队列"
          value={overview?.pendingCount ?? 0}
          unit="条"
          icon={Clock}
          color="bg-amber-50 text-amber-600"
        />
        <StatCard
          title="今日通过率"
          value={overview?.passRate ?? 0}
          unit="%"
          icon={TrendingUp}
          color="bg-cyan-50 text-cyan-600"
        />
      </div>

      {(overview?.pendingCount ?? 0) > 0 && (
        <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-xl p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6 text-amber-600" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-semibold text-amber-900">
              当前有 {overview?.pendingCount} 条内容等待审核
            </div>
            <div className="text-xs text-amber-700 mt-0.5">
              建议及时处理，保证业务内容发布时效
            </div>
          </div>
          <button
            onClick={() => nav('/review')}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-sm rounded-lg transition shrink-0"
          >
            立即处理
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-xl p-6 border border-slate-100 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900 mb-4">快捷入口</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {[
              { to: '/review', label: '审核中心', desc: '处理待审内容', color: 'from-indigo-500 to-blue-600' },
              { to: '/records', label: '审核记录', desc: '查看历史记录', color: 'from-slate-600 to-slate-800' },
              ...(isAdmin() ? [
                { to: '/stats', label: '统计报表', desc: '数据分析视图', color: 'from-emerald-500 to-teal-600' },
                { to: '/config', label: '系统配置', desc: 'Webhook与规则', color: 'from-purple-500 to-fuchsia-600' },
              ] : []),
            ].map(item => (
              <button
                key={item.to}
                onClick={() => nav(item.to)}
                className="group text-left p-4 rounded-xl border border-slate-100 hover:border-slate-200 hover:shadow-md transition-all"
              >
                <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${item.color} mb-3 group-hover:scale-105 transition`} />
                <div className="text-sm font-semibold text-slate-900">{item.label}</div>
                <div className="text-xs text-slate-500 mt-0.5">{item.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm">
          <h3 className="text-base font-semibold text-slate-900 mb-4">个人信息</h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">姓名</span>
              <span className="font-medium text-slate-900">{user?.displayName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">账号</span>
              <span className="font-medium text-slate-900">{user?.username}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">角色</span>
              <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                isAdmin() ? 'bg-purple-100 text-purple-700' : 'bg-indigo-100 text-indigo-700'
              }`}>
                {isAdmin() ? '管理员' : '审核员'}
              </span>
            </div>
            <div className="pt-3 border-t border-slate-100">
              <div className="text-xs text-slate-500 mb-2">按 <kbd className="px-1.5 py-0.5 bg-slate-100 rounded border text-[10px]">?</kbd> 查看快捷键</div>
              <div className="text-xs text-slate-500">审核中心支持高效键盘操作</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
