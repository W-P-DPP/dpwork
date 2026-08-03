import { History } from 'lucide-react'
import EmptyState from '@/components/EmptyState'

interface RunLogsProps {
  /** 头部搜索关键词（后续用于过滤运行记录） */
  keyword: string
}

/**
 * 运行记录占位组件
 *
 * 定时任务内容区「运行记录」页签，当前为占位空状态，后续迭代填充运行数据。
 */
function RunLogs({ keyword }: RunLogsProps) {
  return (
    <EmptyState
      icon={<History />}
      title="暂无运行记录"
      description={keyword ? `未找到与「${keyword}」匹配的记录` : '运行记录开发中'}
    />
  )
}

export default RunLogs
