import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import moment from 'moment'
import { InboxIcon, Loader2, Pause, Play } from 'lucide-react'
import { Table, TableBody, TableRow, TableCell } from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import EmptyState from '@/components/EmptyState'
import { formatCron, getNextRunTime } from './cron'
import type { ScheduledTask } from './types'

interface TaskListProps {
  /** 头部搜索关键词（客户端过滤 title/description） */
  keyword: string
  tasks: ScheduledTask[]
  loading: boolean
  selectedIds: Set<string>
  onToggleSelect: (id: string) => void
}

/** 活跃状态（可暂停 + 可手动执行）；其余（已暂停/停止/失败/未知）仅可执行 */
const ACTIVE_STATUSES = new Set(['pending', 'running', 'active', 'enabled', 'scheduled'])

/** 定时任务「任务列表」tab：无表头表格（复选框/标题/创建时间/执行时间/下次执行时间/操作） */
function TaskList({ keyword, tasks, loading, selectedIds, onToggleSelect }: TaskListProps) {
  const navigate = useNavigate()

  // 客户端按关键词过滤（接口无搜索参数，轮询拉取全量后本地过滤）
  const visibleTasks = useMemo(() => {
    const kw = keyword.trim().toLowerCase()
    if (!kw) return tasks
    return tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(kw) || t.description.toLowerCase().includes(kw),
    )
  }, [tasks, keyword])

  if (loading && tasks.length === 0) {
    return <EmptyState icon={<Loader2 className="size-6 animate-spin" />} title="加载中..." />
  }

  if (visibleTasks.length === 0) {
    return (
      <EmptyState
        icon={<InboxIcon />}
        title="暂无定时任务"
        description={keyword ? `未找到与「${keyword}」匹配的任务` : '当前没有定时任务'}
      />
    )
  }

  return (
    <Table>
      <TableBody>
        {visibleTasks.map((task) => {
          const checked = selectedIds.has(task._id)
          const isActive = ACTIVE_STATUSES.has(task.status)
          const nextRunAt = getNextRunTime(task.cron)
          return (
            <TableRow
              key={task._id}
              data-state={checked ? 'selected' : undefined}
              className="cursor-pointer"
              onClick={() => navigate(`/createTask/${task._id}`)}
            >
              {/* 多选（阻止冒泡，避免误跳转修改页） */}
              <TableCell onClick={(e) => e.stopPropagation()}>
                <Checkbox checked={checked} onCheckedChange={() => onToggleSelect(task._id)} />
              </TableCell>
              {/* 任务标题 */}
              <TableCell className="font-medium">{task.title}</TableCell>
              {/* 创建时间 */}
              <TableCell className="text-muted-foreground">
                {moment(task.createdAt).format('YYYY-MM-DD HH:mm')}
              </TableCell>
              {/* 执行时间（cron 可读描述） */}
              <TableCell>{formatCron(task.cron)}</TableCell>
              {/* 下次执行时间 */}
              <TableCell className="text-muted-foreground">
                {nextRunAt ? '下次执行时间 '+moment(nextRunAt).format('YYYY-MM-DD HH:mm') : '-'}
              </TableCell>
              {/* 操作（阻止冒泡，避免误跳转修改页） */}
              <TableCell onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title="执行"
                    onClick={() => handleExecute(task._id)}
                  >
                    <Play className="size-4" />
                  </Button>
                  {isActive && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      title="暂停"
                      onClick={() => handlePause(task._id)}
                    >
                      <Pause className="size-4" />
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}

// TODO: 执行/暂停接口后端暂无端点，先做 UI，接口定义后在此接入
function handleExecute(taskId: string) {
  void taskId
  // TODO: 接入执行接口
}

function handlePause(taskId: string) {
  void taskId
  // TODO: 接入暂停接口
}

export default TaskList
