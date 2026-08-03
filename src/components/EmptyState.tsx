import type { ReactNode } from 'react'
import {
  Empty,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
  EmptyDescription,
} from '@/components/ui/empty'
import { cn } from '@/lib/utils'

interface EmptyStateProps {
  /** 空状态图标（lucide 图标节点） */
  icon?: ReactNode
  /** 标题 */
  title: string
  /** 描述 */
  description?: string
  /** 额外的 className */
  className?: string
}

/**
 * 通用空状态组件
 *
 * 基于 shadcn Empty 组合，简化 props：传入 icon、title、description 即可展示空状态。
 * 默认占满父容器高度（h-full），内容垂直居中，用于页面/列表无数据时的提示。
 */
function EmptyState({ icon, title, description, className }: EmptyStateProps) {
  return (
    <Empty className={cn('h-full', className)}>
      <EmptyHeader>
        {icon && <EmptyMedia variant="icon">{icon}</EmptyMedia>}
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
    </Empty>
  )
}

export default EmptyState
