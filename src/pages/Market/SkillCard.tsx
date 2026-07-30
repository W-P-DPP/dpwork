import { useState } from 'react'
import { Download, Loader2 } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardDescription, CardAction } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { toast } from '@/components/ui/toast'
import type { Skill } from './types'
import { subscribeSkill } from './http'
import { cn } from '@/lib/utils'

/** 构造图标完整 URL */
function getIconUrl(icon: string): string {
  const base = import.meta.env.VITE_FILE_STATIC_PREFIX
  return `${base}/${icon}`
}

interface SkillCardProps {
  skill: Skill
  /** 是否展示选择模式（已安装页面专用） */
  selectable?: boolean
  /** 是否已选中 */
  selected?: boolean
  /** 切换选中 */
  onToggleSelect?: () => void
}

function SkillCard({ skill, selectable = false, selected = false, onToggleSelect }: SkillCardProps) {
  const [downloading, setDownloading] = useState(false)

  const handleDownload = async () => {
    if (downloading) return
    setDownloading(true)
    try {
      // 1. 下载 + 解压
      await window.skills.download(skill.filePath, skill.key)
      // 2. 订阅
      await subscribeSkill(import.meta.env.VITE_APP_ID, skill.key)
      toast.add({
        type: 'success',
        title: '下载成功',
        description: `${skill.name} 已安装`,
      })
    } catch {
      // 异常已在拦截器和 IPC 中统一处理
    } finally {
      setDownloading(false)
    }
  }

  return (
    <Card
      className={cn(
        'hover:bg-muted transition-colors cursor-pointer group',
        selectable && 'relative',
        selected && 'ring-2 ring-primary',
      )}
      onClick={selectable ? onToggleSelect : undefined}
    >
      <CardHeader>
        <div className="flex items-center gap-2.5">
          <img
            src={getIconUrl(skill.icon)}
            alt={skill.name}
            className="size-8 rounded-md object-cover shrink-0"
          />
          <CardTitle className="truncate">{skill.name}</CardTitle>
        </div>
        <CardDescription className="line-clamp-2">
          {skill.description}
        </CardDescription>
        <CardAction>
          {selectable ? (
            <Checkbox
              checked={selected}
              onCheckedChange={() => onToggleSelect?.()}
              className="opacity-0 group-hover:opacity-100 transition-opacity data-checked:opacity-100"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <Button
              variant="ghost"
              size="icon-sm"
              title="下载"
              disabled={downloading}
              onClick={handleDownload}
            >
              {downloading ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Download className="size-4" />
              )}
            </Button>
          )}
        </CardAction>
      </CardHeader>
    </Card>
  )
}

export default SkillCard
