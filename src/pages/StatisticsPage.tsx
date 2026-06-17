import { useEffect, useState } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  BarChart, Bar, PieChart, Pie, Cell, ResponsiveContainer,
} from 'recharts';
import api from '../utils/api';
import { useAuthStore } from '../stores/authStore';
import type { StatsOverview, TrendPoint, ViolationDistribution, ReviewerStats } from '../../shared/types.js';
import { Loader2, Users, Clock, CheckCircle, TrendingUp, BarChart3, AlertOctagon } from 'lucide-react';

const PIE_COLORS = ['#ef4444', '#f59e0b', '#8b5cf6', '#ec4899', '#10b981', '#06b6d4', '#f97316', '#64748b'];

export default function StatisticsPage() {
  const { user } = useAuthStore();
  const [overview, setOverview] = useState<StatsOverview | null>(null);
  const [trend, setTrend] = useState<TrendPoint[]>([]);
  const [violation, setViolation] = useState<ViolationDistribution[]>([]);
  const [reviewers, setReviewers] = useState<ReviewerStats[]>([]);
  const [days, setDays] = useState(7);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const [o, t, v, r] = await Promise.all([
        api.statsOverview(),
        api.statsTrend(days),
        api.statsViolationTypes(),
        api.statsReviewers(),
      ]);
      setOverview(o);
      setTrend(t);
      setViolation(v);
      setReviewers(r);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [days]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  const totalReview = reviewers.reduce((s, r) => s + r.reviewedCount, 0);
  const avgReviewTime = reviewers.length > 0
    ? Math.round(reviewers.reduce((s, r) => s + r.avgReviewSeconds, 0) / reviewers.length) : 0;
  const avgPassRate = reviewers.length > 0
    ? Math.round(reviewers.reduce((s, r) => s + r.passRate, 0) * 100 / reviewers.length) / 100 : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">统计报表</h1>
          <p className="mt-1 text-sm text-slate-500">审核运营数据与违规分布分析</p>
        </div>
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
          {[7, 14, 30].map(d => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition ${
                days === d ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {d}天
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: '今日提交', value: overview?.todaySubmitted ?? 0, icon: BarChart3, color: 'bg-indigo-50 text-indigo-600' },
          { label: '今日人工审核', value: overview?.todayReviewed ?? 0, icon: CheckCircle, color: 'bg-emerald-50 text-emerald-600' },
          { label: '待处理', value: overview?.pendingCount ?? 0, icon: Clock, color: 'bg-amber-50 text-amber-600' },
          { label: '今日通过率', value: `${overview?.passRate ?? 0}%`, icon: TrendingUp, color: 'bg-cyan-50 text-cyan-600' },
        ].map((k, i) => (
          <div key={i} className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm hover:shadow-md transition">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm text-slate-500">{k.label}</p>
                <p className="mt-2 text-3xl font-bold text-slate-900 tracking-tight">{k.value}</p>
              </div>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${k.color}`}>
                <k.icon className="w-5 h-5" />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-white rounded-xl p-5 border border-slate-100 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">审核量趋势</h3>
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={trend} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="submitted" name="提交量" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="passed" name="通过" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="rejected" name="拒绝" stroke="#ef4444" strokeWidth={2} dot={{ r: 3 }} />
              <Line type="monotone" dataKey="manualReviewed" name="人工审核" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} strokeDasharray="5 5" />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">违规类型分布</h3>
          {violation.every(v => v.count === 0) ? (
            <div className="h-[280px] flex flex-col items-center justify-center text-slate-400 gap-2">
              <AlertOctagon className="w-10 h-10 opacity-30" />
              <div className="text-sm">暂无违规数据</div>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={280}>
              <PieChart>
                <Pie
                  data={violation.filter(v => v.count > 0)}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={90}
                  paddingAngle={3}
                  dataKey="count"
                  nameKey="name"
                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  labelLine={false}
                >
                  {violation.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Violation Detail + Reviewers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">违规类型详情</h3>
          <div className="space-y-3">
            {violation.map((v, i) => (
              <div key={v.code} className="flex items-center gap-3">
                <div
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{ background: PIE_COLORS[i % PIE_COLORS.length] }}
                />
                <div className="w-24 text-sm text-slate-700 shrink-0">{v.name}</div>
                <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.max(2, v.percentage)}%`,
                      background: PIE_COLORS[i % PIE_COLORS.length],
                    }}
                  />
                </div>
                <div className="text-sm font-semibold text-slate-900 w-12 text-right">{v.count}</div>
                <div className="text-xs text-slate-400 w-14 text-right">{v.percentage}%</div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">审核员绩效</h3>
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <Users className="w-3.5 h-3.5" />
              <span>共 {reviewers.length} 人</span>
            </div>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-100">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-slate-500 text-xs">
                  <th className="text-left px-3 py-2 font-medium">审核员</th>
                  <th className="text-right px-3 py-2 font-medium">处理量</th>
                  <th className="text-right px-3 py-2 font-medium">平均用时</th>
                  <th className="text-right px-3 py-2 font-medium">通过率</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {reviewers.map((r, i) => {
                  const max = Math.max(1, ...reviewers.map(x => x.reviewedCount));
                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {r.displayName.slice(0, 1)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-slate-900 font-medium text-xs flex items-center gap-1">
                              {i === 0 && <span className="text-amber-500">🏆</span>}
                              {r.displayName}
                            </div>
                            <div className="h-1 mt-1 bg-slate-100 rounded-full overflow-hidden w-24">
                              <div
                                className="h-full bg-indigo-500 rounded-full"
                                style={{ width: `${(r.reviewedCount / max) * 100}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-slate-900">{r.reviewedCount}</td>
                      <td className="px-3 py-2.5 text-right text-slate-600">{r.avgReviewSeconds}秒</td>
                      <td className="px-3 py-2.5 text-right">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          r.passRate >= 70 ? 'bg-emerald-50 text-emerald-700' :
                          r.passRate >= 40 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'
                        }`}>
                          {r.passRate}%
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center pt-3 border-t border-slate-100">
            <div>
              <div className="text-xs text-slate-500">总处理量</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{totalReview}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">平均用时</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{avgReviewTime}s</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">平均通过率</div>
              <div className="text-lg font-bold text-slate-900 mt-0.5">{avgPassRate}%</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
