import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useChatStore } from '@/store/chat'
import type { SessionMessage } from '@anthropic-ai/claude-agent-sdk'
import { marked } from 'marked'
import { DEFAULT_CHAT_CONFIG } from '~/shared/constant/App'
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

/**
 * 构造一个乐观的 user 消息对象（在 SDK 返回真实数据之前展示）
 */
function makeOptimisticUserMessage(text: string, sessionId?: string): SessionMessage {
  return {
    uuid: crypto.randomUUID(),
    type: 'user',
    session_id: sessionId ?? '',
    message: { role: 'user', content: [{ type: 'text', text }] },
    parent_tool_use_id: null,
  } as SessionMessage
}

/**
 * 构造一条 assistant 消息（中断时把已生成的部分文本固化为一条助手消息）
 */
function makeAssistantMessage(text: string, sessionId?: string): SessionMessage {
  return {
    uuid: crypto.randomUUID(),
    type: 'assistant',
    session_id: sessionId ?? '',
    message: { role: 'assistant', content: [{ type: 'text', text }] },
    parent_tool_use_id: null,
  } as SessionMessage
}

function Chat() {
  const location = useLocation()
  const navigate = useNavigate()

  const messages = useChatStore((s) => s.messages)
  const currentSession = useChatStore((s) => s.currentSession)
  const streamingText = useChatStore((s) => s.streamingText)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const streamError = useChatStore((s) => s.streamError)

  const startStreaming = useChatStore((s) => s.startStreaming)
  const appendMessage = useChatStore((s) => s.appendMessage)
  const appendStreamText = useChatStore((s) => s.appendStreamText)
  const stopStreaming = useChatStore((s) => s.stopStreaming)
  const setStreamError = useChatStore((s) => s.setStreamError)
  const setMessages = useChatStore((s) => s.setMessages)
  const setCurrentSession = useChatStore((s) => s.setCurrentSession)
  const refreshSessions = useChatStore((s) => s.refreshSessions)

  const [inputValue, setInputValue] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const hasProcessedRef = useRef(false)
  // 当前活动流式请求的 requestId（用于中断）
  const streamRequestIdRef = useRef<string | null>(null)
  // 请求代次：每次发送递增，用于隔离新旧请求的 done 回调
  const streamGenRef = useRef(0)
  // 中断是否已乐观处理（ESC/按钮已立即恢复 UI，等 done 只需清理）
  const abortHandledRef = useRef(false)

  // ---- 处理从首页跳转过来的新会话消息 ----
  useEffect(() => {
    const chatConfig = useChatStore.getState().chatConfig
    const stateMsg = chatConfig?.prompt
    if (stateMsg && !hasProcessedRef.current) {
      hasProcessedRef.current = true
      // 清除路由 state，防止刷新时重复发送
      navigate('/chat', { replace: true, state: {} })
      handleSend(stateMsg as string)
    }
  }, [location.state])

  // ---- 自动滚动到底部 ----
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, streamingText])

  // ---- 中断当前对话（ESC / 点击停止按钮） ----
  // 乐观处理：立即恢复 UI（保留部分文本），同时通知主进程真正中断底层流
  const abortStream = useCallback(() => {
    if (abortHandledRef.current || !useChatStore.getState().isStreaming) return
    abortHandledRef.current = true

    // 1. 把已生成的部分文本保留为一条助手消息
    const state = useChatStore.getState()
    const partial = state.streamingText
    if (partial) {
      appendMessage(makeAssistantMessage(partial, state.currentSession?.sessionId))
    }
    // 2. 立即停止转圈、恢复输入（不等主进程 done，避免 SDK 退出延迟）
    stopStreaming()
    refreshSessions()
    // 3. 通知主进程真正中断底层流（后台收尾）
    const requestId = streamRequestIdRef.current
    streamRequestIdRef.current = null
    if (requestId) window.claude.abortPrompt(requestId)
  }, [appendMessage, stopStreaming, refreshSessions])

  // ---- 全局 ESC 中断（流式时 textarea 禁用，无法挂键盘事件到 textarea） ----
  // capture 阶段监听：先于任何组件处理，确保 ESC 一定能触发中断
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented && useChatStore.getState().isStreaming) {
        e.preventDefault()
        abortStream()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [abortStream])

  // ---- 发送消息（新建或续写） ----
  function handleSend(text: string) {
    const trimmed = text.trim()
    if (!trimmed || isStreaming) return

    // 新请求：递增代次，重置中断标记（隔离旧请求的 done 回调）
    const gen = ++streamGenRef.current
    abortHandledRef.current = false

    // 1. 乐观添加用户消息
    appendMessage(makeOptimisticUserMessage(trimmed, currentSession?.sessionId))

    // 2. 开始流式
    startStreaming()
    const chatConfig = useChatStore.getState().chatConfig
    const cfg = {
      ...(chatConfig ?? DEFAULT_CHAT_CONFIG),
      options: {
        ...(chatConfig?.options ?? DEFAULT_CHAT_CONFIG.options),
        // 续写时带上会话 ID，SDK 走 resume；新会话不传
        ...(currentSession?.sessionId ? { sessionId: currentSession.sessionId } : {}),
      },
      prompt: trimmed,
    }
    // 3. 调用 SDK；返回 requestId 供中断使用
    const requestId = window.claude.sendPrompt({
     ...cfg,
      onChunk: (chunk:any) => {
        switch (chunk.type) {
          case 'text_delta':
            appendStreamText(chunk.text ?? '')
            break
          case 'tool_use':
            appendStreamText(`\n\n🔧 **${chunk.name}**\n`)
            break
          case 'thinking':
            // thinking 块在 done 后通过 SDK 消息加载时展示
            break
          case 'result':
            break
        }
      },
      onDone: async (result) => {
        // 只处理当前代次的请求收尾（防旧请求的 done 干扰新请求）
        if (gen !== streamGenRef.current) return

        if (result.aborted) {
          // 中断：若未在 ESC/按钮时乐观处理过，这里兜底保留部分文本
          if (!abortHandledRef.current) {
            const partial = useChatStore.getState().streamingText
            if (partial) {
              appendMessage(makeAssistantMessage(partial, result.sessionId))
            }
            refreshSessions()
          } else if (result.sessionId) {
            // 乐观处理后仍有 sessionId，同步会话元数据（侧边栏识别会话）
            const sessions = await window.claude.listSession()
            const session = sessions.find((s) => s.sessionId === result.sessionId)
            if (session) setCurrentSession(session)
          }
          // 清理乐观处理后可能残留的流式文本，并恢复 UI
          stopStreaming()
          streamRequestIdRef.current = null
          abortHandledRef.current = false
          return
        }

        // 4. 先从 SDK 加载完整消息列表（期间保留流式气泡，避免内容闪烁）
        if (result.sessionId) {
          const sessions = await window.claude.listSession()
          const session = sessions.find((s) => s.sessionId === result.sessionId)
          if (session) {
            setCurrentSession(session)
            const msgs = await window.claude.getSessionMessage(session)
            setMessages(msgs ?? [])
          }
        }

        // 与 setMessages 同批渲染切换，不留中间空帧
        stopStreaming()

        // 5. 通知侧边栏刷新
        refreshSessions()
        streamRequestIdRef.current = null
        abortHandledRef.current = false
      },
      onError: (err:any) => {
        if (gen !== streamGenRef.current) return
        streamRequestIdRef.current = null
        abortHandledRef.current = false
        setStreamError(err)
      },
    })
    streamRequestIdRef.current = requestId
  }

  // ---- 从输入框发送后续消息 ----
  const handleInputSend = (message: string) => {
    handleSend(message)
  }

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
      </div>

      {/* 底部输入框 — 发送后续消息 */}
      <ChatInput
        rows={3}
        value={inputValue}
        onChange={setInputValue}
        onSend={handleInputSend}
        disabled={isStreaming}
        streaming={isStreaming}
        onStop={abortStream}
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
