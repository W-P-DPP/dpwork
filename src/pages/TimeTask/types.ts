/** 定时任务 */
export interface ScheduledTask {
  _id: string
  title: string
  description: string
  cron: string
  /** 任务状态：已知 "pending"，其余（running/paused/...）待后端定义 */
  status: string
  userId: string
  /** 工作空间目录（详情接口可能携带，列表展示不依赖） */
  workspace?: string
  createdAt: string
  updatedAt: string
  __v?: number
}

/** 定时任务创建/更新请求体 */
export interface ScheduledTaskPayload {
  title: string
  description: string
  cron: string
  /** 工作空间目录 */
  workspace: string
  userId: string
}

/** GET /api/scheduledTasks/:id —— 拦截器解包后的 data，形状不确定，做归一化 */
export type ScheduledTaskListResponse =
  | ScheduledTask[]
  | { list?: ScheduledTask[]; total?: number }
