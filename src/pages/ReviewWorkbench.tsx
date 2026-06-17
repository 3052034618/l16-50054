import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import {
  Image as ImageIcon,
  FileText,
  RefreshCw,
  Check,
  X,
  ChevronLeft,
  ChevronRight,
  Filter,
  Square,
  CheckSquare,
  AlertCircle,
  Info,
  Loader2,
  Sparkles,
  Layers,
  User,
  Clock,
} from 'lucide-react';
import api from '../utils/api';
import { useAuthStore } from '../stores/authStore';
import {
  cn,
  formatTime,
  formatRelative,
  VIOLATION_COLORS,
  STATUS_COLORS,
  STATUS_LABELS,
  AUTO_RESULT_LABELS,
  CONTENT_TYPE_LABELS,
  truncateText,
  scoreColor,
} from '../lib/utils';
import type { ContentItem, ViolationType, ViolationTypeItem } from '../../shared/types.js';

export default function ReviewWorkbench() {
  const { user } = useAuthStore();
  const [items, setItems] = useState<ContentItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [filters, setFilters] = useState({ type: '' as '' | 'image' | 'text', source: '' as string });
  const [sources, setSources] = useState<string[]>([]);
  const [violationTypes, setViolationTypes] = useState<ViolationTypeItem[]>([]);
  const [currentViolations, setCurrentViolations] = useState<ViolationType[]>([]);
  const [loading, setLoading] = useState(false);
  const [batchLoading, setBatchLoading] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [toast, setToast] = useState('');

  const mainRef = useRef<HTMLDivElement>(null);

  const current = items[currentIndex];

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, any> = { page: String(page), pageSize: String(pageSize) };
      if (filters.type) params.type = filters.type;
      if (filters.source) params.source = filters.source;
      const res = await api.getQueue(params);
      setItems(res.items);
      setTotal(res.total);
      if (res.items.length > 0 && currentIndex >= res.items.length) {
        setCurrentIndex(0);
      }
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, filters, currentIndex]);

  const loadMeta = async () => {
    const [v, s] = await Promise.all([api.getViolationTypes(), api.getSources().catch(() => [])]);
    setViolationTypes(v);
    setSources(s);
  };

  useEffect(() => { loadMeta(); }, []);
  useEffect(() => { loadList(); }, [loadList]);

  useEffect(() => {
    setCurrentViolations(current?.autoViolationTypes ? [...current.autoViolationTypes] : []);
    setImageError(false);
  }, [current?.id]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  };

  const claimCurrent = async (): Promise<boolean> => {
    if (!current) return false;
    if (current.lockedBy === user?.id) return true;
    try {
      const res = await api.claimTask(current.id);
      if (res.ok) {
        setItems(prev => prev.map(i => i.id === current.id ? { ...i, ...res.item } : i));
        return true;
      }
      showToast(res.message || '领取失败');
      return false;
    } catch (e: any) {
      showToast(e.message);
      return false;
    }
  };

  const doReview = async (status: 'PASSED' | 'REJECTED') => {
    if (!current) return;
    if (status === 'REJECTED' && currentViolations.length === 0) {
      showToast('请选择至少一个违规类型');
      return;
    }
    const claimed = await claimCurrent();
    if (!claimed) return;
    try {
      const res = await api.reviewTask(current.id, {
        status,
        violationTypes: status === 'PASSED' ? [] : currentViolations,
      });
      if (res.ok) {
        showToast(status === 'PASSED' ? '✓ 已通过' : '✗ 已拒绝');
        setSelectedIds(prev => { const n = new Set(prev); n.delete(current.id); return n; });
        if (items.length <= 1 && page > 1) {
          setPage(page - 1);
        } else {
          await loadList();
        }
      }
    } catch (e: any) {
      showToast(e.message);
    }
  };

  const toggleViolation = (code: ViolationType) => {
    setCurrentViolations(prev =>
      prev.includes(code) ? prev.filter(c => c !== code) : [...prev, code]
    );
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === items.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(items.map(i => i.id)));
    }
  };

  const doBatch = async (status: 'PASSED' | 'REJECTED') => {
    if (selectedIds.size === 0) { showToast('请先选择内容'); return; }
    if (status === 'REJECTED' && currentViolations.length === 0) {
      showToast('请先选择违规类型（将应用于所有选中项）');
      return;
    }
    setBatchLoading(true);
    try {
      const res = await api.batchReview({
        ids: Array.from(selectedIds),
        status,
        violationTypes: status === 'PASSED' ? [] : currentViolations,
      });
      showToast(`成功处理 ${res.successCount} 条${res.failedIds.length ? `，${res.failedIds.length} 条失败` : ''}`);
      setSelectedIds(new Set());
      await loadList();
    } catch (e: any) {
      showToast(e.message);
    } finally {
      setBatchLoading(false);
    }
  };

  // ---- Shortcuts ----
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (!mainRef.current || !mainRef.current.contains(document.activeElement)) {
        const tag = (document.activeElement?.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      }

      if (e.key === '?') {
        e.preventDefault();
        const ev = new CustomEvent('open-shortcuts');
        window.dispatchEvent(ev);
        return;
      }

      if (e.key === 'Escape') {
        setSelectedIds(new Set());
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (currentViolations.length > 0) doBatch('REJECTED');
        return;
      }

      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setCurrentIndex(i => Math.max(0, i - 1));
        return;
      }
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setCurrentIndex(i => Math.min(items.length - 1, i + 1));
        return;
      }
      if (e.key === ' ' || e.key.toLowerCase() === 'p') {
        e.preventDefault();
        doReview('PASSED');
        return;
      }
      if (e.key.toLowerCase() === 'x' || e.key.toLowerCase() === 'r') {
        e.preventDefault();
        doReview('REJECTED');
        return;
      }

      const num = parseInt(e.key, 10);
      if (!isNaN(num) && num >= 1 && num <= violationTypes.length) {
        const vt = violationTypes[num - 1];
        if (vt) {
          e.preventDefault();
          toggleViolation(vt.code);
        }
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, currentIndex, current, currentViolations, violationTypes, selectedIds]);

  const allSelected = items.length > 0 && selectedIds.size === items.length;
  const pageCount = Math.ceil(total / pageSize);

  return (
    <div ref={mainRef} className="h-[calc(100vh-7rem)] flex flex-col gap-4">
      {toast && (
        <div className="fixed top-20 right-6 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-2xl text-sm animate-[fadeIn_.2s_ease]">
          {toast}
        </div>
      )}

      {/* Top Bar */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-100 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-slate-900">审核中心</h2>
          <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs font-medium rounded-full">
            待审 {total}
          </span>
        </div>

        <div className="flex-1" />

        <div className="flex items-center gap-2 text-sm">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={filters.type}
            onChange={e => { setFilters(f => ({ ...f, type: e.target.value as any })); setPage(1); }}
            className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          >
            <option value="">全部类型</option>
            <option value="image">图片</option>
            <option value="text">文本</option>
          </select>
          {sources.length > 0 && (
            <select
              value={filters.source}
              onChange={e => { setFilters(f => ({ ...f, source: e.target.value })); setPage(1); }}
              className="px-3 py-1.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            >
              <option value="">全部来源</option>
              {sources.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          )}
          <button
            onClick={() => { loadList(); showToast('列表已刷新'); }}
            className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-500 hover:text-indigo-600 transition"
            title="刷新"
          >
            <RefreshCw className={cn('w-4 h-4', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {/* Batch Bar */}
      {selectedIds.size > 0 && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3 flex items-center gap-3">
          <div className="text-sm font-medium text-indigo-900">
            已选择 <span className="font-bold">{selectedIds.size}</span> 条内容
          </div>
          <div className="flex-1" />
          {currentViolations.length > 0 && (
            <div className="flex items-center gap-1.5 text-xs text-indigo-700">
              <span>违规类型:</span>
              {currentViolations.map(c => (
                <span key={c} className={cn('px-2 py-0.5 rounded-full border text-[10px]', VIOLATION_COLORS[c])}>
                  {violationTypes.find(v => v.code === c)?.name || c}
                </span>
              ))}
            </div>
          )}
          <button
            onClick={() => doBatch('PASSED')}
            disabled={batchLoading}
            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm rounded-lg font-medium transition disabled:opacity-60 flex items-center gap-1.5"
          >
            {batchLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            批量通过
          </button>
          <button
            onClick={() => doBatch('REJECTED')}
            disabled={batchLoading}
            className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-sm rounded-lg font-medium transition disabled:opacity-60 flex items-center gap-1.5"
          >
            {batchLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
            批量拒绝
          </button>
          <button onClick={() => setSelectedIds(new Set())} className="text-xs text-indigo-700 hover:underline px-2">
            清除
          </button>
        </div>
      )}

      {/* Main Work Area */}
      <div className="flex-1 grid grid-cols-12 gap-4 min-h-0">
        {/* Left: Queue list */}
        <div className="col-span-4 bg-white rounded-xl shadow-sm border border-slate-100 flex flex-col min-h-0">
          <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
            <button
              onClick={toggleSelectAll}
              className="text-slate-400 hover:text-indigo-600 transition"
              title="全选"
            >
              {allSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
            </button>
            <span className="text-sm font-medium text-slate-700">待审队列</span>
            <div className="text-xs text-slate-400 ml-auto">
              {items.length > 0 ? `${(page - 1) * pageSize + 1}-${Math.min(page * pageSize, total)} / ${total}` : '暂无数据'}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-slate-400 gap-2">
                <Sparkles className="w-10 h-10 opacity-40" />
                <div className="text-sm">所有内容已处理完毕</div>
                <button onClick={loadList} className="mt-2 text-xs text-indigo-600 hover:underline">
                  刷新查看最新任务
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {items.map((item, idx) => {
                  const selected = selectedIds.has(item.id);
                  const active = idx === currentIndex;
                  const lockedByMe = item.lockedBy === user?.id;
                  const lockedByOther = item.lockedBy && !lockedByMe;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setCurrentIndex(idx)}
                      className={cn(
                        'px-3 py-3 cursor-pointer transition group relative',
                        active ? 'bg-indigo-50/70 ring-1 ring-indigo-200' : 'hover:bg-slate-50'
                      )}
                    >
                      <div className="flex gap-3">
                        <button
                          onClick={e => { e.stopPropagation(); toggleSelect(item.id); }}
                          className={cn(
                            'mt-0.5 shrink-0',
                            active ? 'text-indigo-600' : 'text-slate-300 group-hover:text-slate-500'
                          )}
                        >
                          {selected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                        </button>

                        <div className="w-12 h-12 rounded-lg bg-slate-100 shrink-0 overflow-hidden flex items-center justify-center">
                          {item.type === 'image' ? (
                            <img
                              src={item.content}
                              alt=""
                              className="w-full h-full object-cover"
                              onError={e => { (e.target as HTMLImageElement).outerHTML = `<div class="w-full h-full flex items-center justify-center text-slate-400"><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect width="18" height="18" x="3" y="3" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg></div>`; }}
                            />
                          ) : (
                            <FileText className="w-5 h-5 text-slate-400" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <span className={cn(
                              'text-[10px] px-1.5 py-0.5 rounded border font-medium',
                              item.type === 'image' ? 'bg-sky-50 text-sky-700 border-sky-200' : 'bg-violet-50 text-violet-700 border-violet-200'
                            )}>
                              {CONTENT_TYPE_LABELS[item.type]}
                            </span>
                            <span className={cn('text-[10px] px-1.5 py-0.5 rounded border font-medium', STATUS_COLORS[item.finalStatus])}>
                              {STATUS_LABELS[item.finalStatus]}
                            </span>
                            {item.autoScore !== undefined && (
                              <span className={cn('text-[10px] font-mono font-semibold', scoreColor(item.autoScore))}>
                                {item.autoScore}
                              </span>
                            )}
                            {lockedByMe && (
                              <span className="text-[10px] px-1.5 py-0.5 bg-indigo-600 text-white rounded font-medium">
                                处理中
                              </span>
                            )}
                            {lockedByOther && (
                              <span className="text-[10px] px-1.5 py-0.5 bg-slate-200 text-slate-600 rounded">
                                他人锁定
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-600 leading-snug line-clamp-2">
                            {item.type === 'text' ? truncateText(item.content, 50) : item.source}
                          </div>
                          <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400">
                            <Layers className="w-3 h-3" />
                            <span>{item.source}</span>
                            <Clock className="w-3 h-3" />
                            <span>{formatRelative(item.submitTime)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pagination */}
          {pageCount > 1 && (
            <div className="px-3 py-2 border-t border-slate-100 flex items-center justify-center gap-1 text-sm">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-3 py-1 text-slate-600">{page} / {pageCount}</span>
              <button
                onClick={() => setPage(p => Math.min(pageCount, p + 1))}
                disabled={page === pageCount}
                className="p-1 rounded hover:bg-slate-100 disabled:opacity-30"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Center: Preview */}
        <div className="col-span-5 bg-white rounded-xl shadow-sm border border-slate-100 flex flex-col min-h-0">
          <div className="px-5 py-3 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setCurrentIndex(i => Math.max(0, i - 1))}
                disabled={currentIndex === 0}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-indigo-600 disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  {current ? `${currentIndex + 1} / ${items.length}` : '— / —'}
                </div>
              </div>
              <button
                onClick={() => setCurrentIndex(i => Math.min(items.length - 1, i + 1))}
                disabled={!current || currentIndex >= items.length - 1}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-indigo-600 disabled:opacity-30 disabled:cursor-not-allowed transition"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            {current && (
              <div className="text-xs text-slate-500 font-mono">
                #{current.id.slice(-8)}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-auto p-6 bg-gradient-to-br from-slate-50 to-white">
            {!current ? (
              <div className="h-full flex flex-col items-center justify-center text-slate-400 gap-3">
                <ImageIcon className="w-16 h-16 opacity-30" />
                <div className="text-sm">请从左侧选择待审内容</div>
              </div>
            ) : current.type === 'image' ? (
              <div className="flex items-center justify-center h-full">
                {imageError ? (
                  <div className="flex flex-col items-center gap-3 text-slate-400">
                    <div className="w-32 h-32 rounded-2xl bg-slate-100 border-2 border-dashed border-slate-200 flex items-center justify-center">
                      <ImageIcon className="w-10 h-10 opacity-50" />
                    </div>
                    <div className="text-sm">图片加载失败（模拟URL）</div>
                    <div className="text-xs text-slate-400 max-w-sm text-center break-all">{current.content}</div>
                  </div>
                ) : (
                  <img
                    src={current.content}
                    alt=""
                    className="max-w-full max-h-full object-contain rounded-xl shadow-xl ring-1 ring-slate-200"
                    onError={() => setImageError(true)}
                  />
                )}
              </div>
            ) : (
              <div className="max-w-3xl mx-auto">
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
                  <div className="text-[13px] leading-7 text-slate-800 whitespace-pre-wrap break-words">
                    {current.content}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Auto review hint */}
          {current && (
            <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/50">
              <div className="flex items-start gap-3">
                <div className={cn(
                  'w-8 h-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5',
                  current.autoResult === 'PASSED' ? 'bg-emerald-100 text-emerald-600' :
                  current.autoResult === 'REJECTED' ? 'bg-red-100 text-red-600' :
                  'bg-amber-100 text-amber-600'
                )}>
                  {current.autoResult === 'NEEDS_REVIEW' ? <AlertCircle className="w-4 h-4" /> : <Info className="w-4 h-4" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-medium text-slate-800">AI 建议：{current.autoResult && AUTO_RESULT_LABELS[current.autoResult]}</span>
                    <span className={cn('text-xs font-mono font-semibold', scoreColor(current.autoScore))}>
                      风险分 {current.autoScore ?? '—'}
                    </span>
                  </div>
                  {current.autoViolationTypes && current.autoViolationTypes.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {current.autoViolationTypes.map(c => (
                        <span key={c} className={cn('px-2 py-0.5 rounded-full border text-[11px]', VIOLATION_COLORS[c])}>
                          {violationTypes.find(v => v.code === c)?.name || c}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
                    <div><User className="w-3 h-3 inline mr-1 opacity-60" />来源：{current.source}</div>
                    <div><Clock className="w-3 h-3 inline mr-1 opacity-60" />提交：{formatTime(current.submitTime)}</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Actions */}
        <div className="col-span-3 bg-white rounded-xl shadow-sm border border-slate-100 flex flex-col min-h-0">
          <div className="px-4 py-3 border-b border-slate-100">
            <div className="text-sm font-semibold text-slate-900">审核操作</div>
            <div className="text-[11px] text-slate-400 mt-0.5">支持键盘快捷键，按 <kbd className="px-1 py-0.5 bg-slate-100 rounded border text-[10px]">?</kbd> 查看</div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* Action Buttons */}
            <div className="space-y-2.5">
              <button
                onClick={() => doReview('PASSED')}
                disabled={!current}
                className="w-full py-3.5 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white rounded-xl font-semibold shadow-lg shadow-emerald-500/25 transition-all disabled:opacity-40 active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <Check className="w-5 h-5" />
                <span>通过</span>
                <kbd className="ml-auto text-[10px] bg-white/20 px-1.5 py-0.5 rounded">Space</kbd>
              </button>
              <button
                onClick={() => doReview('REJECTED')}
                disabled={!current}
                className="w-full py-3.5 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700 text-white rounded-xl font-semibold shadow-lg shadow-red-500/25 transition-all disabled:opacity-40 active:scale-[0.98] flex items-center justify-center gap-2"
              >
                <X className="w-5 h-5" />
                <span>拒绝</span>
                <kbd className="ml-auto text-[10px] bg-white/20 px-1.5 py-0.5 rounded">X</kbd>
              </button>
            </div>

            {/* Violation Types */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <label className="text-xs font-semibold text-slate-700">违规类型（拒绝必选）</label>
                {currentViolations.length > 0 && (
                  <button
                    onClick={() => setCurrentViolations([])}
                    className="text-[10px] text-slate-400 hover:text-red-500"
                  >
                    清空
                  </button>
                )}
              </div>
              <div className="space-y-1.5">
                {violationTypes.map((vt, i) => {
                  const checked = currentViolations.includes(vt.code);
                  return (
                    <button
                      key={vt.code}
                      onClick={() => toggleViolation(vt.code)}
                      className={cn(
                        'w-full flex items-center gap-2.5 px-3 py-2 rounded-lg border text-sm transition-all text-left',
                        checked
                          ? `${VIOLATION_COLORS[vt.code]} ring-2 ring-offset-1`
                          : 'bg-white border-slate-200 hover:border-slate-300 text-slate-700'
                      )}
                    >
                      <span className={cn(
                        'w-4 h-4 rounded border flex items-center justify-center shrink-0',
                        checked ? 'bg-white/70 border-transparent' : 'border-slate-300'
                      )}>
                        {checked && <Check className="w-3 h-3 text-current" />}
                      </span>
                      <span className="flex-1 font-medium">{vt.name}</span>
                      <kbd className="text-[10px] text-slate-400 font-mono">{i + 1}</kbd>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Info */}
            <div className="bg-slate-50 rounded-xl p-3 text-[11px] text-slate-500 space-y-1">
              <div className="font-medium text-slate-600 mb-1.5">💡 快捷键速查</div>
              <div>← / A  上一条 &nbsp; → / D  下一条</div>
              <div>Space / P  通过 &nbsp; X / R  拒绝</div>
              <div>1-9  快速选择违规类型</div>
              <div>Ctrl+Enter  批量提交</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
