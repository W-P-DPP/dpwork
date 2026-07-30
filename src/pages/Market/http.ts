import http from '@/services/http'
import type { SkillsResponse, SubscriptionsResponse, DeleteBatchParams } from './types'

/** 获取技能市场列表 */
export function fetchSkills(): Promise<SkillsResponse> {
  return http.get('/skills')
}

/** 获取用户已安装的技能 */
export function fetchSubscriptions(userId: string): Promise<SubscriptionsResponse> {
  return http.get('/subscriptions', { params: { userId } })
}

/** 订阅技能（下载完成后调用） */
export function subscribeSkill(userId: string, skillKey: string): Promise<void> {
  return http.post('/subscriptions', { userId, skillKey })
}

/** 批量删除订阅 */
export function deleteSubscriptionsBatch(params: DeleteBatchParams): Promise<void> {
  return http.delete('/subscriptions/batch', { data: params })
}
