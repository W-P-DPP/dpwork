import { useCallback, useEffect, useRef } from 'react'
import { useChatStore } from '@/store/chat'
import type { SessionMessage } from '@anthropic-ai/claude-agent-sdk'
import { DEFAULT_CHAT_CONFIG } from '~/shared/constant/App'

/**
 * 构造一条用户消息（发送前乐观添加，提升响应速度）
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

export interface UseChatStreamResult {
  /** 发送消息（新建或续写）；内部做 trim + isStreaming 校验 */
  send: (text: string) => void
  /** 乐观中断当前流式请求（ESC / 停止按钮） */
  abort: () => void
  /** 是否正在流式响应（订阅自 store） */
  isStreaming: boolean
}

/**
 * 对话发送 / 中断编排 hook。
 * 流式 UI 状态托管在 useChatStore；本 hook 只负责请求生命周期
 * （requestId、请求代次隔离、乐观中断）与全局 ESC 中断。
 */
export function useChatStream(): UseChatStreamResult {
  // 订阅 store：响应式值参与 send 逻辑，变更须进依赖数组
  const isStreaming = useChatStore((s) => s.isStreaming)
  const currentSession = useChatStore((s) => s.currentSession)

  // store actions（zustand 引用稳定，列进依赖数组但不触发重算）
  const appendMessage = useChatStore((s) => s.appendMessage)
  const startStreaming = useChatStore((s) => s.startStreaming)
  const appendStreamText = useChatStore((s) => s.appendStreamText)
  const stopStreaming = useChatStore((s) => s.stopStreaming)
  const setStreamError = useChatStore((s) => s.setStreamError)
  const setMessages = useChatStore((s) => s.setMessages)
  const setCurrentSession = useChatStore((s) => s.setCurrentSession)
  const refreshSessions = useChatStore((s) => s.refreshSessions)

  // 当前活动流式请求的 requestId（用于中断）
  const streamRequestIdRef = useRef<string | null>(null)
  // 请求代次：每次发送递增，用于隔离新旧请求的 done 回调
  const streamGenRef = useRef(0)
  // 中断是否已乐观处理（ESC/按钮已立即恢复 UI，等 done 只需清理）
  const abortHandledRef = useRef(false)

  // ---- 中断当前对话（ESC / 点击停止按钮） ----
  // 乐观处理：立即恢复 UI（保留部分文本），同时通知主进程真正中断底层流
  const abort = useCallback(() => {
    // 归属守卫：只有发起本次流的实例（持有 requestId）能真正执行中断。
    // 多组件复用 hook 时，非发起者的 ESC 监听也会触发，但在此直接返回，
    // 避免重复固化部分文本、误 stopStreaming 导致主进程流不被中断。
    if (
      abortHandledRef.current ||
      !useChatStore.getState().isStreaming ||
      !streamRequestIdRef.current
    ) {
      return
    }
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
        abort()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [abort])

  // ---- 发送消息（新建或续写） ----
  const send = useCallback(
    (text: string) => {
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
        onChunk: (chunk) => {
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
        onError: (err) => {
          if (gen !== streamGenRef.current) return
          streamRequestIdRef.current = null
          abortHandledRef.current = false
          setStreamError(err)
        },
      })
      streamRequestIdRef.current = requestId
    },
    [
      isStreaming,
      currentSession,
      appendMessage,
      startStreaming,
      appendStreamText,
      stopStreaming,
      setStreamError,
      setMessages,
      setCurrentSession,
      refreshSessions,
    ],
  )

  return { send, abort, isStreaming }
}
