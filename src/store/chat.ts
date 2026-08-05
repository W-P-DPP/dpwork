import { create } from 'zustand'
import type { SessionMessage, SDKSessionInfo } from '@anthropic-ai/claude-agent-sdk'
import type { UseAnthropic } from "~/type/useAnthropic";
import { DEFAULT_CHAT_CONFIG } from '~/shared/constant/App';

interface ChatStore {

  chatConfig:UseAnthropic.IUseAnthropicConfig| null,

  /** 当前会话的消息列表 */
  messages: SessionMessage[]
  /** 当前选中的会话信息 */
  currentSession: SDKSessionInfo | null

  // ---- 流式状态 ----
  /** 流式响应的累积文本 */
  streamingText: string
  /** 是否正在等待 AI 响应 */
  isStreaming: boolean
  /** 流式响应中的错误信息 */
  streamError: string | null
  /** 侧边栏刷新计数器，每次新建/更新会话后 +1 */
  sessionsRefreshKey: number

  /** plan 模式产出的待批准计划；批准/忽略/新发送后清空 */
  pendingPlan: { sessionId: string; text: string } | null
  setPendingPlan: (plan: { sessionId: string; text: string } | null) => void

  /** default 模式待批准的编辑权限请求（可多条，流暂停等待用户确认） */
  pendingPermissions: UseAnthropic.PermissionRequestInfo[] | null
  setPendingPermissions: (list: UseAnthropic.PermissionRequestInfo[] | null) => void

  setChatConfig:(config:UseAnthropic.IUseAnthropicConfig)=>void,
  resetChatConfig:()=>void,
  /** 设置消息 */
  setMessages: (messages: SessionMessage[]) => void
  /** 追加单条消息 */
  appendMessage: (message: SessionMessage) => void
  /** 设置当前会话 */
  setCurrentSession: (session: SDKSessionInfo | null) => void
  /** 开始流式响应 */
  startStreaming: () => void
  /** 追加流式文本 */
  appendStreamText: (chunk: string) => void
  /** 结束流式响应 */
  stopStreaming: () => void
  /** 设置流式错误 */
  setStreamError: (error: string | null) => void
  /** 触发侧边栏刷新 */
  refreshSessions: () => void
  /** 清空所有状态 */
  clear: () => void
}

export const useChatStore = create<ChatStore>((set) => ({
  chatConfig:DEFAULT_CHAT_CONFIG,
  messages: [],
  currentSession: null,

  streamingText: '',
  isStreaming: false,
  streamError: null,
  sessionsRefreshKey: 0,

  pendingPlan: null,
  pendingPermissions: null,

  setChatConfig:(config:UseAnthropic.IUseAnthropicConfig)=>set({ chatConfig:config }),
  resetChatConfig:()=>set({chatConfig:null}),

  setMessages: (messages) => set({ messages }),
  appendMessage: (message) => set((s) => ({ messages: [...s.messages, message] })),
  setCurrentSession: (session) => set({ currentSession: session }),

  startStreaming: () => set({ isStreaming: true, streamingText: '', streamError: null }),
  appendStreamText: (chunk) => set((s) => ({ streamingText: s.streamingText + chunk })),
  stopStreaming: () => set({ isStreaming: false, streamingText: '' }),
  setStreamError: (error) => set({ streamError: error, isStreaming: false }),

  refreshSessions: () => set((s) => ({ sessionsRefreshKey: s.sessionsRefreshKey + 1 })),
  setPendingPlan: (plan) => set({ pendingPlan: plan }),
  setPendingPermissions: (list) => set({ pendingPermissions: list }),

  clear: () =>
    set({
      messages: [],
      currentSession: null,
      streamingText: '',
      isStreaming: false,
      streamError: null,
      pendingPlan: null,
      pendingPermissions: null,
    }),
}))
