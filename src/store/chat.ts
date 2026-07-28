import { create } from 'zustand'
import type { SessionMessage, SDKSessionInfo } from '@anthropic-ai/claude-agent-sdk'

interface ChatStore {
  /** 当前会话的消息列表 */
  messages: SessionMessage[]
  /** 当前选中的会话信息 */
  currentSession: SDKSessionInfo | null
  /** 设置消息 */
  setMessages: (messages: SessionMessage[]) => void
  /** 设置当前会话 */
  setCurrentSession: (session: SDKSessionInfo | null) => void
  /** 清空 */
  clear: () => void
}

export const useChatStore = create<ChatStore>((set) => ({
  messages: [],
  currentSession: null,
  setMessages: (messages) => set({ messages }),
  setCurrentSession: (session) => set({ currentSession: session }),
  clear: () => set({ messages: [], currentSession: null }),
}))
