import { create } from 'zustand'
import { fetchScheduledTasks } from '@/pages/TimeTask/http'
import { useChatStore } from '@/store/user'
import type { ScheduledTask, ScheduledTaskListResponse } from '@/pages/TimeTask/types'

/** 后端响应形状不确定：裸数组 或 { list, total }，统一归一化为数组 */
function normalizeTasks(data: ScheduledTaskListResponse): ScheduledTask[] {
  if (Array.isArray(data)) return data
  return Array.isArray(data?.list) ? data.list : []
}

type FetchMode = 'initial' | 'refresh' | 'poll'

interface ScheduledTaskStore {
  tasks: ScheduledTask[]
  /** 首屏加载（表格区显示加载态） */
  loading: boolean
  /** 手动刷新（刷新按钮旋转） */
  refreshing: boolean
  /** 请求在途，防轮询/手动请求重叠 */
  inFlight: boolean
  /** initial=首屏/挂载刷新，refresh=刷新按钮，poll=静默轮询（不闪 loading） */
  fetchTasks: (mode?: FetchMode) => Promise<void>
}

export const useScheduledTaskStore = create<ScheduledTaskStore>((set, get) => ({
  tasks: [],
  loading: true, // 首次进入任务列表直接显示加载态，避免闪「暂无」
  refreshing: false,
  inFlight: false,

  fetchTasks: async (mode = 'poll') => {
    if (get().inFlight) return // 防重叠
    set({ inFlight: true })
    if (mode === 'refresh') set({ refreshing: true })
    if (mode === 'initial') set({ loading: true })
    try {
      const data = await fetchScheduledTasks(useChatStore.getState().user_id)
      set({ tasks: normalizeTasks(data) })
    } catch {
      // 异常已由 http 拦截器统一 toast，这里静默
    } finally {
      set({ inFlight: false, loading: false, refreshing: false })
    }
  },
}))
