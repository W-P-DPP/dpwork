import http from '@/services/http'
import type { ScheduledTask, ScheduledTaskListResponse, ScheduledTaskPayload } from './types'

/** 获取用户定时任务列表（id 通过 query 传参） */
export function fetchScheduledTasks(userId: string): Promise<ScheduledTaskListResponse> {
  return http.get('/scheduledTasks', { params: { userId } })
}

/** 获取单个定时任务详情（编辑回填） */
export function fetchScheduledTask(id: string): Promise<ScheduledTask> {
  return http.get(`/scheduledTasks/${id}`)
}

/** 创建定时任务 */
export function                 createScheduledTask(payload: ScheduledTaskPayload): Promise<ScheduledTask> {
  return http.post('/scheduledTasks', payload)
}

/** 更新定时任务 */
export function updateScheduledTask(id: string, payload: ScheduledTaskPayload): Promise<ScheduledTask> {
  return http.put(`/scheduledTasks/${id}`, payload)
}

/** 批量删除定时任务 */
export function deleteScheduledTasks(ids: string[]): Promise<void> {
  return http.delete('/scheduledTasks/batch', { data: { ids } })
}
