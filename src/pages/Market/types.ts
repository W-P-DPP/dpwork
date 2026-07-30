/** 技能 */
export interface Skill {
  _id: string
  key: string
  name: string
  description: string
  version: string
  author: string
  category: string
  tags: string[],
  folders: string[],
  icon: string
  filePath: string
  status: string
  downloadCount: number
  createdAt: string
  updatedAt: string
}

/** /api/skills 响应 */
export interface SkillsResponse {
  list: Skill[]
  total: number
  page: number
  limit: number
}

/** 订阅记录（含嵌套 Skill） */
export interface Subscription {
  _id: string
  userId: string
  skillKey: string
  status: string
  cancelledAt: string | null
  subscribedAt: string
  skill: Skill
}

/** GET /api/subscriptions 响应（拦截器解包后） */
export interface SubscriptionsResponse {
  subscriptions: Subscription[]
  total: number
}

/** DELETE /api/subscriptions/batch 请求体 */
export interface DeleteBatchParams {
  items: { userId: string; skillKey: string }[]
}
