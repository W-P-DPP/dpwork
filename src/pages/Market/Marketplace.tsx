import type { Skill } from './types'
import SkillCard from './SkillCard'

interface MarketplaceProps {
  skills: Skill[]
  loading: boolean
}

function Marketplace({ skills, loading }: MarketplaceProps) {
  if (loading) {
    return (
      <div className="p-4 text-center text-muted-foreground">加载中...</div>
    )
  }

  if (skills.length === 0) {
    return (
      <div className="p-4 text-center text-muted-foreground">暂无技能</div>
    )
  }

  return (
    <div className="p-4">
      <div className="grid grid-cols-3 gap-4">
        {skills.map((skill) => (
          <SkillCard key={skill._id} skill={skill} />
        ))}
      </div>
    </div>
  )
}

export default Marketplace
