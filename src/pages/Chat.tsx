import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ShieldOff, X } from 'lucide-react'
import { useChatStore } from '@/store/chat'
import type { SessionMessage } from '@anthropic-ai/claude-agent-sdk'
import type { UseAnthropic } from '~/type/useAnthropic'
import { marked } from 'marked'
import { useChatStream } from '@/hooks/use-chat-stream'
import ChatInput from '@/components/ChatInput'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible'

/**
 * 从 user 消息的 content 中提取用户实际输入的纯文本
 * 过滤掉系统自动注入的 IDE 上下文（如 <ide_opened_file> <ide_selection>）
 * content 可能是 string 或 Array<{type:'text', text:string} | ...>
 */
function extractUserText(msg: SessionMessage): string {
  const m = msg.message as any
  if (!m) return ''
  if (typeof m.content === 'string') return m.content
  if (Array.isArray(m.content)) {
    return m.content
      .filter((block: any) => {
        if (block.type !== 'text' || !block.text) return false
        if (/^<ide_(opened_file|selection)/.test(block.text.trim())) return false
        return true
      })
      .map((block: any) => block.text)
      .join('\n')
  }
  return JSON.stringify(m, null, 2)
}

/** 获取 content blocks 数组，兼容 string 类型 */
function getBlocks(msg: SessionMessage): any[] {
  const m = msg.message as any
  if (!m) return []
  if (typeof m.content === 'string') return [{ type: 'text', text: m.content }]
  if (Array.isArray(m.content)) return m.content
  return []
}

/** 判断 user 消息是否为 agent 工具循环自动产生的（如 tool_result） */
function isSyntheticUser(msg: SessionMessage): boolean {
  return !!(msg.parent_tool_use_id || (msg as any).isSynthetic)
}

function ThinkingBlock({ text }: { text: string }) {
  const [open, setOpen] = useState(false)

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors cursor-pointer select-none">
        <span className="transition-transform duration-200" style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)' }}>
          ›
        </span>
        <span>思考过程</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-1 ml-4 pl-3 py-2 border-l-2 border-gray-300 dark:border-gray-600 text-xs text-gray-500 dark:text-gray-400 whitespace-pre-wrap break-words leading-relaxed">
          {text}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

/** 给 HTML 中每个 <pre> 块包裹容器并添加复制按钮 */
function wrapCodeBlocks(html: string): string {
  return html
    .replace(/<pre>/g, '<div class="code-block-wrapper relative group/code"><pre>')
    .replace(
      /<\/pre>/g,
      '</pre><button class="copy-btn absolute top-2 right-2 text-[11px] px-2 py-0.5 rounded bg-gray-700 text-gray-300 opacity-0 group-hover/code:opacity-100 hover:bg-gray-600 transition-opacity cursor-pointer">复制</button></div>',
    )
}

function Markdown({ text }: { text: string }) {
  const raw = useMemo(() => marked.parse(text) as string, [text])
  const html = useMemo(() => wrapCodeBlocks(raw), [raw])

  const handleClick = useCallback((e: React.MouseEvent) => {
    const btn = (e.target as HTMLElement).closest('.copy-btn')
    if (!btn) return
    const wrapper = btn.closest('.code-block-wrapper')
    const code = wrapper?.querySelector('pre')?.textContent ?? ''
    navigator.clipboard.writeText(code).then(() => {
      btn.textContent = '已复制'
      setTimeout(() => { btn.textContent = '复制' }, 1500)
    })
  }, [])

  return (
    <div
      className="markdown-body break-words"
      dangerouslySetInnerHTML={{ __html: html }}
      onClick={handleClick}
    />
  )
}

function AssistantBlock({ block }: { block: any }) {
  switch (block.type) {
    case 'text':
      if (!block.text) return null
      return <Markdown text={block.text} />

    case 'thinking':
      if (!block.thinking) return null
      return <ThinkingBlock text={block.thinking} />

    case 'tool_use':
    case 'mcp_tool_use':
    case 'server_tool_use': {
      const input = block.input as Record<string, unknown> | undefined
      const filePath = (input?.file_path as string) ?? (input?.filePath as string)
      return (
        <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1.5 flex-wrap">
          <span>🔧</span>
          <span className="font-medium">{block.name}</span>
          {filePath && (
            <span className="font-mono text-[11px] text-gray-400 dark:text-gray-500">
              {filePath}
            </span>
          )}
        </div>
      )
    }

    default:
      return null
  }
}

/** 获取消息的时间戳（毫秒） */
function getTimestamp(msg: SessionMessage): number | null {
  const ts = (msg as any).timestamp
  if (!ts) return null
  const d = new Date(ts).getTime()
  return Number.isNaN(d) ? null : d
}

/** 格式化时间间隔 */
function formatDelta(ms: number): string {
  if (ms < 1000) return `${ms}ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`
  const min = Math.floor(ms / 60_000)
  const sec = Math.round((ms % 60_000) / 1000)
  return `${min}m ${sec}s`
}

/** 从 assistant 消息中提取 token 用量 */
function getUsage(msg: SessionMessage): { input: number; output: number } | null {
  try {
    const m = msg.message as any
    const usage = m?.message?.usage
    if (usage && typeof usage.input_tokens === 'number' && typeof usage.output_tokens === 'number') {
      return { input: usage.input_tokens, output: usage.output_tokens }
    }
  } catch { /* ignore */ }
  return null
}

/** 格式化 token 数 */
function formatTokens(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}

function Chat() {
  const location = useLocation()
  const navigate = useNavigate()

  const messages = useChatStore((s) => s.messages)
  const currentSession = useChatStore((s) => s.currentSession)
  const streamingText = useChatStore((s) => s.streamingText)
  const streamError = useChatStore((s) => s.streamError)

  // 发送/中断编排（含全局 ESC 中断）：内部自持请求生命周期 refs
  const { send, abort, isStreaming, pendingPlan, approvePlan } = useChatStream()
  const setPendingPlan = useChatStore((s) => s.setPendingPlan)
  const pendingPermissions = useChatStore((s) => s.pendingPermissions)
  const setPendingPermissions = useChatStore((s) => s.setPendingPermissions)
  const permissionMode = useChatStore((s) => s.chatConfig?.options?.permissionMode)
  const deniedItems = useChatStore((s) => s.deniedItems)
  const removeDeniedItem = useChatStore((s) => s.removeDeniedItem)
  const clearDeniedItems = useChatStore((s) => s.clearDeniedItems)
  const setChatConfig = useChatStore((s) => s.setChatConfig)

  // ---- default 模式：监听主进程转发的编辑批准请求，挂入 store 展示批准卡片 ----
  useEffect(() => {
    const unsubscribe = window.claude.onPermissionRequest((req) => {
      const state = useChatStore.getState()
      // 同一 toolUseID 去重（主进程可能重复投递）
      if (state.pendingPermissions?.some((p) => p.toolUseID === req.toolUseID)) return
      setPendingPermissions([...(state.pendingPermissions ?? []), req])
    })
    return unsubscribe
  }, [setPendingPermissions])

  // ---- 响应用户对编辑的批准/拒绝，并把该请求从待批准列表移除 ----
  const respondPermission = useCallback(
    (req: UseAnthropic.PermissionRequestInfo, behavior: 'allow' | 'deny') => {
      window.claude.respondPermission({
        requestId: req.requestId,
        toolUseID: req.toolUseID,
        behavior,
        ...(behavior === 'deny' ? { message: '用户拒绝了该操作' } : {}),
      })
      setPendingPermissions(
        (useChatStore.getState().pendingPermissions ?? []).filter(
          (p) => p.toolUseID !== req.toolUseID,
        ),
      )
    },
    [setPendingPermissions],
  )

  const [inputValue, setInputValue] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const hasProcessedRef = useRef(false)

  // ---- 拒绝横幅：切到 default 模式（下一次发送生效）并清空已拒绝记录 ----
  const switchToDefaultMode = useCallback(() => {
    const current = useChatStore.getState().chatConfig
    setChatConfig({
      prompt: current?.prompt ?? '',
      options: {
        ...(current?.options ?? {}),
        permissionMode: 'default',
      },
    })
    clearDeniedItems()
  }, [setChatConfig, clearDeniedItems])

  // ---- 处理从首页跳转过来的新会话消息 ----
  useEffect(() => {
    const chatConfig = useChatStore.getState().chatConfig
    const stateMsg = chatConfig?.prompt
    if (stateMsg && !hasProcessedRef.current) {
      hasProcessedRef.current = true
      // 清除路由 state，防止刷新时重复发送
      navigate('/chat', { replace: true, state: {} })
      send(stateMsg as string)
    }
  }, [location.state, navigate, send])

  // ---- 自动滚动到底部 ----
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, streamingText, deniedItems])

  // ======================== 消息列表渲染 ========================

  const enriched = useMemo(() => {
    let lastUserTs: number | null = null
    return messages
      .filter((msg) => msg.type === 'user' || msg.type === 'assistant')
      .map((msg) => {
        const ts = getTimestamp(msg)
        let responseTime: number | null = null
        let usage: { input: number; output: number } | null = null
        if (msg.type === 'user') {
          if (ts != null && !isSyntheticUser(msg)) lastUserTs = ts
        } else {
          if (lastUserTs != null && ts != null) responseTime = ts - lastUserTs
          usage = getUsage(msg)
        }
        return { msg, responseTime, usage }
      })
  }, [messages])

  const totals = useMemo(() => {
    let totalTime = 0
    let totalInput = 0
    let totalOutput = 0
    for (const { responseTime, usage } of enriched) {
      if (responseTime) totalTime += responseTime
      if (usage) {
        totalInput += usage.input
        totalOutput += usage.output
      }
    }
    return { totalTime, totalInput, totalOutput }
  }, [enriched])

  const hasTotals = totals.totalTime > 0 || totals.totalInput > 0
  const hasContent = messages.length > 0 || isStreaming

  return (
    <div className="flex flex-col h-full">
      {/* 会话标题 */}
      <div className="shrink-0 px-4 py-3 border-b border-gray-200 dark:border-gray-800">
        <h2 className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
          {currentSession?.summary ?? (isStreaming ? '新对话（进行中）' : '--')}
        </h2>
        {hasTotals && (
          <div className="text-[11px] text-gray-400 dark:text-gray-500 mt-0.5 flex items-center gap-3 whitespace-nowrap">
            <span>总耗时 {formatDelta(totals.totalTime)}</span>
            <span>总 token ↑{formatTokens(totals.totalInput)} ↓{formatTokens(totals.totalOutput)}</span>
          </div>
        )}
      </div>

      {/* 消息展示区 */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4">
        {hasContent ? (
          <div className="flex flex-col gap-4 max-w-7xl mx-auto">
            {enriched.map(({ msg, responseTime, usage }) => {
              const isUser = msg.type === 'user'

              if (isUser) {
                const text = extractUserText(msg)
                if (!text) return null

                if (isSyntheticUser(msg)) {
                  return (
                    <div
                      key={msg.uuid}
                      className="flex justify-start"
                    >
                      <div className="max-w-[85%] border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs text-gray-500 dark:text-gray-400">
                        <p className="whitespace-pre-wrap break-words line-clamp-6">{text}</p>
                      </div>
                    </div>
                  )
                }

                return (
                  <div
                    key={msg.uuid}
                    className="flex justify-end"
                  >
                    <div className="max-w-[70%] bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-l-2xl rounded-tr-2xl px-4 py-3 text-sm">
                      <p className="whitespace-pre-wrap break-words">{text}</p>
                    </div>
                  </div>
                )
              }

              // 助手消息
              const blocks = getBlocks(msg)
              if (blocks.length === 0) return null

              return (
                <div
                  key={msg.uuid}
                  className="flex justify-start items-start gap-3"
                >
                  <div className="max-w-[85%] min-w-0 text-sm text-gray-900 dark:text-gray-100 flex flex-col gap-2">
                    {blocks.map((block: any, i: number) => (
                      <AssistantBlock key={i} block={block} />
                    ))}
                  </div>
                  {/* 响应时间 + token 用量 — 右侧展示 */}
                  {(responseTime != null || usage != null) && (
                    <div className="shrink-0 text-[11px] text-gray-400 dark:text-gray-500 flex items-center gap-2 whitespace-nowrap pt-0.5">
                      {responseTime != null && (
                        <span>{formatDelta(responseTime)}</span>
                      )}
                      {usage != null && (
                        <span>↑{formatTokens(usage.input)} ↓{formatTokens(usage.output)}</span>
                      )}
                    </div>
                  )}
                </div>
              )
            })}

            {/* ---- 流式响应区域 ---- */}
            {isStreaming && (
              <div className="flex justify-start items-start gap-3">
                <div className="max-w-[85%] min-w-0 text-sm text-gray-900 dark:text-gray-100 flex flex-col gap-2">
                  {streamingText ? (
                    <>
                      <Markdown text={streamingText} />
                      <span className="inline-block w-2 h-4 bg-gray-400 dark:bg-gray-500 animate-pulse rounded-sm" />
                    </>
                  ) : (
                    <span className="text-gray-400 dark:text-gray-500 animate-pulse">
                      思考中...
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-400 dark:text-gray-500">
            暂无消息，在下方输入开始对话
          </div>
        )}

        {/* 错误提示 */}
        {streamError && (
          <div className="mx-auto max-w-7xl mt-4 p-3 bg-red-50 dark:bg-red-950 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-700 dark:text-red-300">
            ❌ {streamError}
          </div>
        )}

        {/* ---- 计划审批横幅 ---- */}
        {pendingPlan && currentSession && pendingPlan.sessionId === currentSession.sessionId && (
          <div className="mx-auto max-w-7xl mt-4 rounded-lg border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950 p-4">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 className="text-sm font-medium text-blue-900 dark:text-blue-100">待批准计划</h3>
              <div className="flex items-center gap-2">
                <button
                  disabled={isStreaming}
                  onClick={() => setPendingPlan(null)}
                  className="px-3 py-1.5 rounded-md text-xs text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  忽略
                </button>
                <button
                  disabled={isStreaming}
                  onClick={approvePlan}
                  className="px-3 py-1.5 rounded-md text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition-colors"
                >
                  批准执行
                </button>
              </div>
            </div>
            <div className="max-h-80 overflow-y-auto rounded-md bg-white dark:bg-gray-900 p-3">
              <Markdown text={pendingPlan.text} />
            </div>
          </div>
        )}

        {/* ---- 编辑批准横幅（default 模式：每次编辑前请求用户批准） ---- */}
        {pendingPermissions && pendingPermissions.length > 0 && (
          <div className="mx-auto max-w-7xl mt-4 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4">
            <h3 className="text-sm font-medium text-amber-900 dark:text-amber-100 mb-3">编辑待批准</h3>
            {pendingPermissions.map((req) => {
              const input = (req.input ?? {}) as Record<string, unknown>
              const filePath = (input.file_path as string) ?? (input.filePath as string)
              return (
                <div key={req.toolUseID} className="mb-3 last:mb-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                      {req.displayName ?? req.toolName}
                    </span>
                    {filePath && (
                      <span className="font-mono text-[11px] text-gray-500 dark:text-gray-400">
                        {filePath}
                      </span>
                    )}
                  </div>
                  {req.title && (
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">{req.title}</p>
                  )}
                  {/* 按钮不随 isStreaming 禁用：流正暂停等待本次批准 */}
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      onClick={() => respondPermission(req, 'allow')}
                      className="px-3 py-1.5 rounded-md text-xs font-medium text-white bg-green-600 hover:bg-green-500 transition-colors cursor-pointer"
                    >
                      允许
                    </button>
                    <button
                      onClick={() => respondPermission(req, 'deny')}
                      className="px-3 py-1.5 rounded-md text-xs text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors cursor-pointer"
                    >
                      拒绝
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {/* ---- 操作被拒绝横幅（dontAsk / auto 模式：SDK 自动拒绝非预批准/有风险工具） ---- */}
        {['dontAsk', 'auto'].includes(permissionMode as string) && deniedItems.length > 0 && (
          <div className="mx-auto max-w-7xl mt-4 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950 p-4">
            <div className="flex items-center justify-between gap-3 mb-3">
              <h3 className="text-sm font-medium text-amber-900 dark:text-amber-100 flex items-center gap-1.5">
                <ShieldOff className="size-4" />
                操作被拒绝
              </h3>
              <button
                disabled={isStreaming}
                onClick={switchToDefaultMode}
                className="px-3 py-1.5 rounded-md text-xs font-medium text-white bg-amber-600 hover:bg-amber-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                切到默认模式
              </button>
            </div>
            <p className="mb-2 text-xs text-amber-700 dark:text-amber-300">
              {permissionMode === 'auto'
                ? 'auto 模式：模型分类器判定该操作有风险，已自动拒绝执行。'
                : 'dontAsk 模式：未预批准的操作会被自动拒绝。'}
            </p>
            <div className="flex flex-col gap-2">
              {deniedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-2 rounded-md bg-white dark:bg-gray-900 border border-amber-100 dark:border-amber-900 px-3 py-2"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-medium text-gray-900 dark:text-gray-100">
                        {item.toolName}
                      </span>
                      {item.decisionReasonType && (
                        <span className="text-[11px] text-gray-400 dark:text-gray-500">
                          {item.decisionReasonType}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400 whitespace-pre-wrap break-words line-clamp-2">
                      {(item.decisionReason ?? item.message) || '该操作未被预批准，已自动拒绝。'}
                    </p>
                  </div>
                  <button
                    onClick={() => removeDeniedItem(item.id)}
                    className="shrink-0 rounded-sm p-0.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-600 dark:hover:text-gray-300 transition-colors cursor-pointer"
                    aria-label="关闭"
                  >
                    <X className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 底部输入框 — 发送后续消息 */}
      <ChatInput
        rows={3}
        value={inputValue}
        onChange={setInputValue}
        onSend={send}
        disabled={isStreaming}
        streaming={isStreaming}
        onStop={abort}
        placeholder={
          currentSession
            ? `继续对话...`
            : `向 ${import.meta.env.VITE_APP_NAME || 'DP Agent'} 发送消息`
        }
      />
    </div>
  )
}

export default Chat
