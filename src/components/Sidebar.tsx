import { useEffect, useState, useCallback } from 'react'
import { NavLink } from 'react-router-dom'
import { Button } from './ui/button'
import { PanelLeftClose, RotateCw } from 'lucide-react'
import TaskTree from '@/components/TaskTree'
import { SDKSessionInfo } from '@anthropic-ai/claude-agent-sdk'
import { useChatStore } from '@/store/chat'

interface SidebarProps {
  collapsed: boolean
  onToggle: () => void
}
const sidebarLinks = [
  { to: '/', label: '新任务', icon: '🏠' },
  { to: '/timeTask', label: '定时任务', icon: '🏠' },
  { to: '/market', label: '方案市场', icon: '🏠' },
  { to: '/mcp', label: 'MCP', icon: '🏠' },
  { to: '/rag', label: '知识库', icon: '🏠' },
  // 在这里添加更多导航项

]

function Sidebar({ collapsed, onToggle }: SidebarProps) {
  const [sessions, setSessions] = useState<SDKSessionInfo[]>([])
  const sessionsRefreshKey = useChatStore((s) => s.sessionsRefreshKey)

  const getSession = useCallback(() => {
    window.claude.listSession().then((list) => {
      console.log('会话历史:', list)
      setSessions(list)
    }).catch((err) => {
      console.error('获取会话历史失败:', err)
      setSessions([])
    })
  }, [])

  // 初次加载 + 每次新建会话后自动刷新
  useEffect(() => {
    getSession()
  }, [getSession, sessionsRefreshKey])

  if (collapsed) return null

  return (
    <aside className="h-full  dark:bg-gray-950 p-4 flex flex-col">
      {/* 头部区域 */}
      {/* 头部区域：折叠按钮 */}
      <div className="flex items-center justify-between dark:border-gray-800">
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={onToggle}
          title="收起侧边栏"
        >
          <PanelLeftClose className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0"
          onClick={() => window.location.reload()}
          title="重启"
        >
          <RotateCw className="h-4 w-4" />
        </Button>
      </div>
      {/* 侧边栏内容区 */}
      {/* 侧边栏内容区-导航区 */}
      <nav className="flex shrink-0 flex-col gap-1 border-b border-gray-200 dark:border-gray-800 pb-3 mb-3">
        {sidebarLinks.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.to === '/'}
            className={({ isActive }) =>
              `sidebar-link flex items-center gap-3 px-3 py-2 rounded-[8px] text-sm transition-colors ${isActive
                ? 'active text-gray-900 dark:text-gray-100 font-medium'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100'
              }`
            }
          >
            <span className="text-base">{link.icon}</span>
            <span className='font-bold text-base'>{link.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* 侧边栏内容区-任务树区 */}
      <TaskTree sessions={sessions || []} />

      {/* 底部区域：可放置用户信息、设置入口等 */}
      <div className="shrink-0 border-t border-gray-200 dark:border-gray-800 pt-3">
        <div className="text-xs text-gray-400 dark:text-gray-500 truncate">
          {import.meta.env.VITE_APP_NAME || 'DP Agent'}({import.meta.env.VITE_APP_VERSION})
        </div>
      </div>
    </aside>
  )
}

export default Sidebar
