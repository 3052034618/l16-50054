import { useEffect, useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/Tabs';
import {
  Link2,
  ShieldAlert,
  Save,
  TestTube,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Loader2,
  ChevronRight,
  ListChecks,
  AlertTriangle,
} from 'lucide-react';
import api from '../utils/api';
import { cn, formatTime } from '../lib/utils';
import type { WebhookConfig, WebhookLogItem, ViolationTypeItem } from '../../shared/types.js';

export default function ConfigPage() {
  const [activeTab, setActiveTab] = useState('webhook');
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">系统配置</h1>
        <p className="mt-1 text-sm text-slate-500">Webhook回调、审核规则、违规类型管理</p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="bg-slate-100 p-1 rounded-xl inline-flex w-fit">
          <TabsTrigger value="webhook" className="flex items-center gap-1.5">
            <Link2 className="w-4 h-4" />
            Webhook配置
          </TabsTrigger>
          <TabsTrigger value="violation" className="flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4" />
            违规类型
          </TabsTrigger>
          <TabsTrigger value="logs" className="flex items-center gap-1.5">
            <ListChecks className="w-4 h-4" />
            回调日志
          </TabsTrigger>
        </TabsList>

        <TabsContent value="webhook" className="mt-6">
          <WebhookConfigPanel />
        </TabsContent>
        <TabsContent value="violation" className="mt-6">
          <ViolationTypesPanel />
        </TabsContent>
        <TabsContent value="logs" className="mt-6">
          <WebhookLogsPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function WebhookConfigPanel() {
  const [cfg, setCfg] = useState<WebhookConfig | null>(null);
  const [url, setUrl] = useState('');
  const [secret, setSecret] = useState('');
  const [maxRetries, setMaxRetries] = useState(3);
  const [retryInterval, setRetryInterval] = useState(60);
  const [backoff, setBackoff] = useState(2.0);
  const [enabled, setEnabled] = useState(true);
  const [events, setEvents] = useState<string[]>(['content.passed', 'content.rejected', 'content.needs_review']);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; statusCode: number; responseText: string } | null>(null);

  const load = async () => {
    const c = await api.getWebhookConfig();
    if (c) {
      setCfg(c);
      setUrl(c.url);
      setSecret(c.secret);
      setMaxRetries(c.maxRetries);
      setRetryInterval(c.retryInterval);
      setBackoff(c.backoffMultiplier);
      setEnabled(c.enabled);
      setEvents(c.events.length > 0 ? c.events : events);
    }
  };

  useEffect(() => { load(); }, []);

  const showMsg = (msg: string, ok: boolean) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 2500);
  };

  const save = async () => {
    if (!url || !secret) { showMsg('URL 和 Secret 必填', false); return; }
    setSaving(true);
    try {
      await api.saveWebhookConfig({
        id: cfg?.id || `wh-${Date.now()}`,
        url, secret,
        maxRetries,
        retryInterval,
        backoffMultiplier: backoff,
        enabled,
        events,
      });
      showMsg('配置已保存', true);
      await load();
    } catch (e: any) {
      showMsg(e.message || '保存失败', false);
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    if (!url || !secret) { showMsg('请先填写 URL 和 Secret', false); return; }
    setTesting(true);
    setTestResult(null);
    try {
      const res = await api.testWebhook({ url, secret });
      setTestResult(res);
      showMsg(res.ok ? '测试成功' : `测试失败：${res.statusCode || '网络错误'}`, res.ok);
    } catch (e: any) {
      setTestResult({ ok: false, statusCode: 0, responseText: e.message });
      showMsg(e.message || '测试失败', false);
    } finally {
      setTesting(false);
    }
  };

  const toggleEvent = (e: string) => {
    setEvents(prev => prev.includes(e) ? prev.filter(x => x !== e) : [...prev, e]);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {toast && (
        <div className={`fixed top-20 right-6 z-50 px-4 py-2.5 rounded-xl shadow-xl text-sm ${toast.ok ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`}>
          {toast.msg}
        </div>
      )}

      <div className="lg:col-span-2 bg-white rounded-xl p-6 border border-slate-100 shadow-sm space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Webhook 回调配置</h3>
            <p className="text-xs text-slate-500 mt-0.5">审核结果变更时将通过 HTTP POST 通知业务方</p>
          </div>
          <div className={`flex items-center gap-1.5 text-xs ${enabled ? 'text-emerald-600' : 'text-slate-400'}`}>
            <span className={`w-2 h-2 rounded-full ${enabled ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'}`} />
            {enabled ? '已启用' : '已停用'}
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">回调地址 URL</label>
            <input
              value={url}
              onChange={e => setUrl(e.target.value)}
              placeholder="https://your-business.com/api/webhook"
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition font-mono text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">签名密钥 Secret</label>
            <input
              value={secret}
              onChange={e => setSecret(e.target.value)}
              placeholder="用于签名验证，建议随机字符串"
              className="w-full px-4 py-2.5 rounded-lg border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none transition font-mono text-sm"
            />
            <div className="text-[11px] text-slate-400 mt-1">请求将携带 X-Webhook-Secret 头部供业务方校验</div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">订阅事件</label>
            <div className="flex flex-wrap gap-2">
              {[
                { v: 'content.passed', label: '内容通过' },
                { v: 'content.rejected', label: '内容拒绝' },
                { v: 'content.needs_review', label: '需人工复核' },
              ].map(e => (
                <button
                  key={e.v}
                  onClick={() => toggleEvent(e.v)}
                  className={cn(
                    'px-3 py-1.5 rounded-lg border text-sm font-medium transition',
                    events.includes(e.v)
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                  )}
                >
                  <span className="flex items-center gap-1.5">
                    {events.includes(e.v) ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5 opacity-30" />}
                    {e.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">最大重试次数</label>
              <input
                type="number"
                min={0}
                max={10}
                value={maxRetries}
                onChange={e => setMaxRetries(parseInt(e.target.value, 10) || 0)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">初始间隔(秒)</label>
              <input
                type="number"
                min={1}
                value={retryInterval}
                onChange={e => setRetryInterval(parseInt(e.target.value, 10) || 60)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">退避因子</label>
              <input
                type="number"
                min={1}
                step={0.5}
                value={backoff}
                onChange={e => setBackoff(parseFloat(e.target.value) || 1)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 outline-none text-sm"
              />
            </div>
          </div>

          <div className="bg-blue-50/50 border border-blue-100 rounded-lg p-3 text-xs text-blue-800 space-y-1">
            <div className="font-medium flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              重试策略说明
            </div>
            <div>第 N 次重试等待时间 = 初始间隔 × 退避因子^(N-1)</div>
            <div>
              当前配置：第1次
              {Array.from({ length: Math.min(maxRetries, 5) }).map((_, i) => {
                const wait = Math.round(retryInterval * Math.pow(backoff, i));
                return <span key={i}> → <span className="font-semibold">{wait}s</span></span>;
              })}
              {maxRetries > 5 && <span className="text-blue-500"> …共{maxRetries}次</span>}
            </div>
          </div>

          <div className="flex items-center justify-between p-3 bg-slate-50 rounded-lg">
            <div>
              <div className="text-sm font-medium text-slate-800">启用 Webhook 回调</div>
              <div className="text-xs text-slate-500 mt-0.5">关闭后将不触发任何回调通知</div>
            </div>
            <button
              onClick={() => setEnabled(!enabled)}
              className={cn(
                'relative w-11 h-6 rounded-full transition-colors',
                enabled ? 'bg-indigo-600' : 'bg-slate-300'
              )}
            >
              <span className={cn(
                'absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform',
                enabled ? 'left-[22px]' : 'left-0.5'
              )} />
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={save}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-medium transition shadow-sm disabled:opacity-60"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            保存配置
          </button>
          <button
            onClick={test}
            disabled={testing}
            className="flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-medium transition shadow-sm disabled:opacity-60"
          >
            {testing ? <Loader2 className="w-4 h-4 animate-spin" /> : <TestTube className="w-4 h-4" />}
            发送测试
          </button>
        </div>

        {testResult && (
          <div className={cn(
            'rounded-lg p-4 text-sm',
            testResult.ok ? 'bg-emerald-50 border border-emerald-200 text-emerald-900' : 'bg-red-50 border border-red-200 text-red-900'
          )}>
            <div className="flex items-center gap-2 font-medium mb-1.5">
              {testResult.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-red-600" />}
              {testResult.ok ? '测试成功' : '测试失败'}
              {testResult.statusCode > 0 && <span className="font-mono text-xs ml-auto opacity-70">HTTP {testResult.statusCode}</span>}
            </div>
            <div className="text-xs opacity-80 font-mono break-all whitespace-pre-wrap max-h-24 overflow-auto">
              {testResult.responseText || '(无响应体)'}
            </div>
          </div>
        )}
      </div>

      <div className="bg-gradient-to-br from-slate-900 to-indigo-950 rounded-xl p-6 text-white shadow-lg">
        <h4 className="font-semibold text-sm mb-4">📋 Webhook 请求示例</h4>
        <pre className="text-[11px] leading-relaxed bg-black/30 rounded-lg p-4 overflow-auto font-mono">
{`POST /your-webhook HTTP/1.1
Host: your-domain.com
Content-Type: application/json
X-Webhook-Secret: <your-secret>

{
  "event": "content.passed",
  "timestamp": 1718...
  "data": {
    "id": "cnt-xxx",
    "type": "image/text",
    "source": "shop-app",
    "bizId": "biz-xxx",
    "finalStatus": "PASSED",
    "autoResult": "NEEDS_REVIEW",
    "autoScore": 68,
    "finalViolationTypes": [],
    "reviewerId": "reviewer-001"
  }
}`}
        </pre>
        <div className="mt-4 pt-4 border-t border-white/10 text-[11px] text-indigo-200 space-y-1">
          <div>• 事件值：content.passed / content.rejected / content.needs_review</div>
          <div>• 失败将按重试策略自动补推</div>
          <div>• 建议使用幂等处理，以 id 作为去重键</div>
        </div>
      </div>
    </div>
  );
}

function ViolationTypesPanel() {
  const [list, setList] = useState<ViolationTypeItem[]>([]);

  useEffect(() => {
    api.getViolationTypes().then(setList);
  }, []);

  return (
    <div className="bg-white rounded-xl p-6 border border-slate-100 shadow-sm">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900">违规类型字典</h3>
          <p className="text-xs text-slate-500 mt-0.5">审核员标记的违规类型，数据积累后可用于模型优化</p>
        </div>
        <button
          onClick={() => api.getViolationTypes().then(setList)}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-600 hover:text-indigo-600 transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          刷新
        </button>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-100">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-xs">
            <tr>
              <th className="text-left px-4 py-3 font-medium">排序</th>
              <th className="text-left px-4 py-3 font-medium">编码</th>
              <th className="text-left px-4 py-3 font-medium">名称</th>
              <th className="text-left px-4 py-3 font-medium">说明</th>
              <th className="text-left px-4 py-3 font-medium w-24">状态</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {list.map(v => (
              <tr key={v.code} className="hover:bg-slate-50/50">
                <td className="px-4 py-3 text-slate-400 font-mono text-xs">{v.sortOrder}</td>
                <td className="px-4 py-3 font-mono text-xs text-indigo-600 font-semibold">{v.code}</td>
                <td className="px-4 py-3 font-medium text-slate-900">{v.name}</td>
                <td className="px-4 py-3 text-slate-600 text-xs">{v.description}</td>
                <td className="px-4 py-3">
                  <span className={cn(
                    'px-2 py-0.5 rounded-full text-xs font-medium border',
                    v.enabled ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-500 border-slate-200'
                  )}>
                    {v.enabled ? '启用' : '停用'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-5 p-4 bg-indigo-50/50 rounded-lg border border-indigo-100 text-xs text-indigo-800">
        <div className="font-medium mb-1">💡 数据价值</div>
        <div>违规类型标注数据将持续积累，可定期导出用于训练/微调自动审核模型，不断提升AI识别准确率。</div>
      </div>
    </div>
  );
}

function WebhookLogsPanel() {
  const [page, setPage] = useState(1);
  const [logs, setLogs] = useState<{ items: WebhookLogItem[]; total: number }>({ items: [], total: 0 });
  const [loading, setLoading] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getWebhookLogs(page, 15);
      setLogs(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [page]);

  const retry = async (logId: string) => {
    setRetryingId(logId);
    try {
      const res = await api.retryWebhook(logId);
      alert(res.ok ? '重试成功' : '重试失败，请查看日志');
      await load();
    } catch (e: any) {
      alert(e.message);
    } finally {
      setRetryingId(null);
    }
  };

  const pageCount = Math.ceil(logs.total / 15);

  return (
    <div className="bg-white rounded-xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900">Webhook 回调日志</h3>
          <p className="text-xs text-slate-500 mt-0.5">查看所有回调记录，支持失败重试</p>
        </div>
        <button onClick={load} className="flex items-center gap-1.5 px-3 py-1.5 text-xs text-slate-600 hover:text-indigo-600 transition">
          <RefreshCw className={cn('w-3.5 h-3.5', loading && 'animate-spin')} />
          刷新
        </button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-xs border-b border-slate-100">
            <tr>
              <th className="text-left px-4 py-3 font-medium">时间</th>
              <th className="text-left px-4 py-3 font-medium">事件</th>
              <th className="text-left px-4 py-3 font-medium">内容ID</th>
              <th className="text-left px-4 py-3 font-medium">次数</th>
              <th className="text-left px-4 py-3 font-medium">状态</th>
              <th className="text-left px-4 py-3 font-medium">响应</th>
              <th className="text-left px-4 py-3 font-medium w-20"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {loading ? (
              <tr><td colSpan={7} className="py-12 text-center"><Loader2 className="w-5 h-5 animate-spin text-indigo-500 mx-auto" /></td></tr>
            ) : logs.items.length === 0 ? (
              <tr><td colSpan={7} className="py-12 text-center text-slate-400 text-sm">暂无日志</td></tr>
            ) : logs.items.map(log => (
              <tr key={log.id} className="hover:bg-slate-50/50">
                <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{formatTime(log.createdAt)}</td>
                <td className="px-4 py-3">
                  <span className={cn(
                    'text-[11px] px-2 py-0.5 rounded-full border font-medium',
                    log.event.includes('pass') ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                    log.event.includes('reject') ? 'bg-red-50 text-red-700 border-red-200' :
                    log.event.includes('need') ? 'bg-amber-50 text-amber-700 border-amber-200' :
                    'bg-slate-50 text-slate-700 border-slate-200'
                  )}>
                    {log.event.replace('content.', '')}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-slate-600">{log.contentId.slice(-10)}</td>
                <td className="px-4 py-3 text-xs">
                  <span className={cn('font-mono font-semibold', log.attempt > log.maxAttempts * 0.6 ? 'text-amber-600' : 'text-slate-600')}>
                    {log.attempt}/{log.maxAttempts}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={cn(
                    'inline-flex items-center gap-1 text-xs font-medium',
                    log.success ? 'text-emerald-600' : 'text-red-600'
                  )}>
                    {log.success ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                    {log.success ? '成功' : '失败'}
                    {log.statusCode && <span className="text-slate-400 ml-1 font-mono">({log.statusCode})</span>}
                  </span>
                </td>
                <td className="px-4 py-3 max-w-xs">
                  {log.response ? (
                    <div className="text-[11px] text-slate-500 font-mono truncate" title={log.response}>
                      {log.response.slice(0, 60)}
                    </div>
                  ) : (
                    <span className="text-slate-300 text-xs">-</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {!log.success && log.attempt < log.maxAttempts && (
                    <button
                      onClick={() => retry(log.id)}
                      disabled={retryingId === log.id}
                      className="flex items-center gap-1 text-xs px-2 py-1 rounded-md bg-indigo-50 text-indigo-700 hover:bg-indigo-100 transition disabled:opacity-50"
                    >
                      {retryingId === log.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <ChevronRight className="w-3 h-3" />}
                      重试
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pageCount > 1 && (
        <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between">
          <div className="text-xs text-slate-500">共 {logs.total} 条</div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4 rotate-180" />
            </button>
            <span className="text-xs text-slate-600 px-2">{page}/{pageCount}</span>
            <button
              onClick={() => setPage(p => Math.min(pageCount, p + 1))}
              disabled={page === pageCount}
              className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
