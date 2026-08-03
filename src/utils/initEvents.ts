import { useScheduledTaskStore } from '@/store/scheduledTasks'

/**
 * 全局事件初始化：系统级每 5s 轮询定时任务列表（全局常驻，不随页面/路由卸载）。
 * 返回清理函数，供 App 挂载/卸载时启动与回收。
 * 后续其它全局事件可在此集中扩展。
 */
export function initGlobalEvents(): () => void {
  const store = () => useScheduledTaskStore.getState()
  void store().fetchTasks('poll') // 立即拉一次，不等 5s
  const timer = window.setInterval(() => {
    void store().fetchTasks('poll') // 每 5s 静默轮询；inFlight 守卫防重叠
  }, 5000)
  return () => window.clearInterval(timer) // StrictMode 双调用下正确清理
}
