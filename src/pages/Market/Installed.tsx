import SkillCard from './SkillCard'
import type { Subscription } from './types'

interface InstalledProps {
  subscriptions: Subscription[]
  loading: boolean
  selectedKeys: Set<string>
  onToggleSelect: (skillKey: string) => void
}

function Installed({ subscriptions, loading, selectedKeys, onToggleSelect }: InstalledProps) {
  if (loading) {
    return (
      <div className="p-4 text-center text-muted-foreground">加载中...</div>
    )
  }

  if (subscriptions.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground">暂无已安装技能</div>
    )
  }

  return (
    <div className="p-4">
      <div className="grid grid-cols-3 gap-4">
        {subscriptions.map((sub) => (
          <SkillCard
            key={sub._id}
            skill={sub.skill}
            selectable
            selected={selectedKeys.has(sub.skillKey)}
            onToggleSelect={() => onToggleSelect(sub.skillKey)}
          />
        ))}
      </div>
    </div>
  )
}

export default Installed
