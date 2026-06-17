import { useEffect, useState } from 'react';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Filter,
  Loader2,
  Eye,
  X,
} from 'lucide-react';
import api from '../utils/api';
import {
  cn,
  formatTime,
  STATUS_COLORS,
  STATUS_LABELS,
  CONTENT_TYPE_LABELS,
  VIOLATION_COLORS,
  truncateText,
  scoreColor,
} from '../lib/utils';
import { useAuthStore } from '../stores/authStore';
import type { ContentItem, FinalStatus, ContentType, User, ViolationType } from '../../shared/types.js';

export default function AuditRecordsPage() {
  const { isAdmin } = useAuthStore();
  const [items, setItems] = useState<ContentItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: '' as '' | FinalStatus,
    type: '' as '' | ContentType,
    source: '' as string,
    bizId: '' as string,
    reviewerId: '' as string,
  });
  const [sources, setSources] = useState<string[]>([]);
  const [reviewers, setReviewers] = useState<User[]>([]);
  const [detail, setDetail] = useState<ContentItem | null>(null);
  const [violationTypes, setViolationTypes] = useState<{ code: string; name: string }[]>([]);

  const vtMap: Record<string, string> = violationTypes.reduce((acc, v) => {
    acc[v.code] = v.name;
    return acc;
  }, {} as Record<string, string>);

  const load = async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page: String(page), pageSize: String(pageSize) };
      if (filters.status) params.status = filters.status;
      if (filters.type) params.type = filters.type;
      if (filters.source) params.source = filters.source;
      if (filters.bizId) params.bizId = filters.bizId;
      if (filters.reviewerId) params.reviewerId = filters.reviewerId;
      const res = await api.getRecords(params);
      setItems(res.items);
      setTotal(res.total);
    } finally {
      setLoading(false);
    }
  };

  const loadMeta = async () => {
    const [s, v, vt] = await Promise.all([
      api.getSources().catch(() => []),
      isAdmin() ? api.getReviewers().catch(() => []) : Promise.resolve([]),
      api.getViolationTypes().catch(() => []),
    ]);
    setSources(s);
    setReviewers(v);
    setViolationTypes(vt);
  };

  useEffect(() => { loadMeta(); }, []);
  useEffect(() => { load(); }, [page, filters]);

  const pageCount = Math.ceil(total / pageSize);

  const showDetail = (item: ContentItem) => {
    setDetail(item);
  };

  const renderViolations = (item: ContentItem) => {
    const types = (item.finalViolationTypes && item.finalViolationTypes.length > 0)
      ? item.finalViolationTypes
      : (item.autoViolationTypes || []);
    if (types.length === 0) return <span className="text-slate-300">-</span>;
    return (
      <div className="flex flex-wrap gap-1">
        {types.map(c => (
          <span
            key={c}
            className={cn('px-1.5 py-0.5 rounded border text-[10px]', VIOLATION_COLORS[c as ViolationType] || VIOLATION_COLORS.OTHER)}
          >
            {vtMap[c] || c}
          </span>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">审核记录</h1>
        <p className="mt-1 text-sm text-slate-500">历史审核结果查询与详情查看</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-100 flex flex-wrap items-center gap-3">
        <Filter className="w-4 h-4 text-slate-400" />
        <select
          value={filters.status}
          onChange={e => { setFilters(f => ({ ...f, status: e.target.value as any })); setPage(1); }}
          className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">全部状态</option>
          <option value="PASSED">通过</option>
          <option value="REJECTED">拒绝</option>
          <option value="PENDING">待审核</option>
          <option value="REVIEWING">审核中</option>
        </select>
        <select
          value={filters.type}
          onChange={e => { setFilters(f => ({ ...f, type: e.target.value as any })); setPage(1); }}
          className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">全部类型</option>
          <option value="image">图片</option>
          <option value="text">文本</option>
        </select>
        {sources.length > 0 && (
          <select
            value={filters.source}
            onChange={e => { setFilters(f => ({ ...f, source: e.target.value })); setPage(1); }}
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">全部来源</option>
            {sources.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
        )}
        {isAdmin() && reviewers.length > 0 && (
          <select
            value={filters.reviewerId}
            onChange={e => { setFilters(f => ({ ...f, reviewerId: e.target.value })); setPage(1); }}
            className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">全部审核员</option>
            {reviewers.map(r => <option key={r.id} value={r.id}>{r.displayName}</option>)}
          </select>
        )}
        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={filters.bizId}
            onChange={e => setFilters(f => ({ ...f, bizId: e.target.value }))}
            placeholder="搜索业务ID"
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <button
          onClick={() => { setFilters({ status: '', type: '', source: '', bizId: '', reviewerId: '' }); setPage(1); }}
          className="px-3 py-2 text-sm text-slate-500 hover:text-indigo-600 transition"
        >
          重置
        </button>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 text-slate-500 text-xs border-b border-slate-100">
                <th className="text-left px-4 py-3 font-medium">ID</th>
                <th className="text-left px-4 py-3 font-medium">类型</th>
                <th className="text-left px-4 py-3 font-medium">内容摘要</th>
                <th className="text-left px-4 py-3 font-medium">来源</th>
                <th className="text-left px-4 py-3 font-medium">AI风险分</th>
                <th className="text-left px-4 py-3 font-medium">违规类型</th>
                <th className="text-left px-4 py-3 font-medium">状态</th>
                <th className="text-left px-4 py-3 font-medium">审核员</th>
                <th className="text-left px-4 py-3 font-medium">提交时间</th>
                <th className="text-left px-4 py-3 font-medium w-16"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-500 mx-auto" />
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-slate-400 text-sm">
                    暂无记录
                  </td>
                </tr>
              ) : items.map(item => (
                <tr key={item.id} className="hover:bg-slate-50 transition">
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {item.id.slice(-10)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      'text-[11px] px-1.5 py-0.5 rounded border font-medium',
                      item.type === 'image' ? 'bg-sky-50 text-sky-700 border-sky-200' : 'bg-violet-50 text-violet-700 border-violet-200'
                    )}>
                      {CONTENT_TYPE_LABELS[item.type]}
                    </span>
                  </td>
                  <td className="px-4 py-3 max-w-xs">
                    {item.type === 'image' ? (
                      <div className="flex items-center gap-2">
                        <img
                          src={item.content}
                          alt=""
                          className="w-8 h-8 rounded object-cover bg-slate-100"
                          onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                        <span className="text-xs text-slate-500 truncate">{item.source}</span>
                      </div>
                    ) : (
                      <span className="text-sm text-slate-700 line-clamp-1">{truncateText(item.content, 40)}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-xs">{item.source}</td>
                  <td className={`px-4 py-3 font-mono text-xs font-semibold ${scoreColor(item.autoScore)}`}>
                    {item.autoScore ?? '-'}
                  </td>
                  <td className="px-4 py-3">{renderViolations(item)}</td>
                  <td className="px-4 py-3">
                    <span className={cn('text-[11px] px-2 py-0.5 rounded-full border font-medium', STATUS_COLORS[item.finalStatus])}>
                      {STATUS_LABELS[item.finalStatus]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {item.reviewerId ? reviewers.find(r => r.id === item.reviewerId)?.displayName || item.reviewerId.slice(-6) : '-'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{formatTime(item.submitTime)}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => showDetail(item)}
                      className="p-1.5 rounded-lg hover:bg-indigo-50 text-slate-400 hover:text-indigo-600 transition"
                      title="查看详情"
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pageCount > 1 && (
          <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between">
            <div className="text-xs text-slate-500">
              共 {total} 条，第 {page}/{pageCount} 页
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage(p => Math.min(pageCount, p + 1))}
                disabled={page === pageCount}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-6" onClick={() => setDetail(null)}>
          <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[85vh] flex flex-col overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">内容详情</h3>
              <button onClick={() => setDetail(null)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700">
                <X className="w-4.5 h-4.5 w-[18px] h-[18px]" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500 mb-1">内容ID</div>
                  <div className="font-mono text-slate-900">{detail.id}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">业务ID</div>
                  <div className="text-slate-900">{detail.bizId}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">内容类型</div>
                  <div className="text-slate-900">{CONTENT_TYPE_LABELS[detail.type]}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">来源</div>
                  <div className="text-slate-900">{detail.source}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">提交时间</div>
                  <div className="text-slate-900">{formatTime(detail.submitTime)}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">审核时间</div>
                  <div className="text-slate-900">{detail.reviewTime ? formatTime(detail.reviewTime) : '-'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">AI风险分</div>
                  <div className={cn('font-semibold', scoreColor(detail.autoScore))}>{detail.autoScore ?? '-'}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">最终状态</div>
                  <span className={cn('text-[11px] px-2 py-0.5 rounded-full border font-medium', STATUS_COLORS[detail.finalStatus])}>
                    {STATUS_LABELS[detail.finalStatus]}
                  </span>
                </div>
              </div>

              <div>
                <div className="text-xs text-slate-500 mb-2">内容</div>
                {detail.type === 'image' ? (
                  <div className="bg-slate-50 rounded-xl p-4 flex items-center justify-center min-h-[200px]">
                    <img
                      src={detail.content}
                      alt=""
                      className="max-w-full max-h-[400px] object-contain rounded-lg"
                      onError={e => { (e.target as HTMLImageElement).outerHTML = `<div class="text-slate-400 text-sm">图片加载失败：${detail.content}</div>`; }}
                    />
                  </div>
                ) : (
                  <div className="bg-slate-50 rounded-xl p-5 text-sm leading-7 text-slate-800 whitespace-pre-wrap break-words">
                    {detail.content}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="bg-slate-50 rounded-xl p-4">
                  <div className="text-xs text-slate-500 mb-2">AI 识别违规类型</div>
                  <div className="flex flex-wrap gap-1.5">
                    {detail.autoViolationTypes && detail.autoViolationTypes.length > 0
                      ? detail.autoViolationTypes.map(c => (
                          <span key={c} className={cn('px-2 py-0.5 rounded-full border text-xs', VIOLATION_COLORS[c as ViolationType])}>
                            {vtMap[c] || c}
                          </span>
                        ))
                      : <span className="text-slate-400 text-xs">无</span>}
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl p-4">
                  <div className="text-xs text-slate-500 mb-2">最终判定违规类型</div>
                  <div className="flex flex-wrap gap-1.5">
                    {detail.finalViolationTypes && detail.finalViolationTypes.length > 0
                      ? detail.finalViolationTypes.map(c => (
                          <span key={c} className={cn('px-2 py-0.5 rounded-full border text-xs', VIOLATION_COLORS[c as ViolationType])}>
                            {vtMap[c] || c}
                          </span>
                        ))
                      : <span className="text-slate-400 text-xs">无</span>}
                  </div>
                </div>
              </div>

              {detail.remark && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
                  <div className="text-xs text-amber-600 mb-1">审核备注</div>
                  {detail.remark}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
