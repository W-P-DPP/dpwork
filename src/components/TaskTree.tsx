import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'
import { SDKSessionInfo } from '@anthropic-ai/claude-agent-sdk'
import { useChatStore } from '@/store/chat'
import moment from 'moment'

/** 截断字符串，超过 maxLen 的用 "..." 代替 */
function truncate(str: string, maxLen: number) {
  if (str.length <= maxLen) return str
  return str.slice(0, maxLen) + '...'
}

/** 格式化时间戳 */
function formatTime(ts: number) {
  return moment(ts).format('YYYY-MM-DD HH:mm')
}

interface Props {
  sessions?: SDKSessionInfo[]
}

function TaskTree({ sessions = [] }: Props) {
  const [open, setOpen] = useState(true)
  const count = sessions.length
  const navigate = useNavigate()
  const { setMessages, setCurrentSession } = useChatStore()

  const handleClick = async (session: SDKSessionInfo) => {
    setCurrentSession(session)
    const messages = await window.claude.getSessionMessage(session)
    console.log('getMessage', messages, session)
    setMessages(messages ?? [])
    navigate('/chat')
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-y-auto">
      {/* 任务树 */}
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="sidebar-link flex w-full items-center gap-2 px-3 py-2 rounded-[8px] text-sm transition-colors text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100">
          <span className="text-sm leading-none transition-transform duration-200" style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)' }}>
            ›
          </span>
          <span className="flex-1 text-left font-bold text-base">任务</span>
          {count > 0 && (
            <span className="text-xs bg-[#EBEBEB] dark:bg-gray-800 px-1.5 py-0.5 rounded">
              {count}
            </span>
          )}
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="ml-4 mt-1 flex flex-col gap-0.5">
            {sessions.map((session) => (
              <div
                key={session.sessionId}
                title={`${session.summary}\n${formatTime(session.lastModified)}`}
                className="sidebar-link group flex items-center gap-3 px-3 py-2 rounded-[8px] text-sm text-gray-500 dark:text-gray-500 cursor-pointer"
                onClick={() => handleClick(session)}
              >
                <span className="text-base">💬</span>
                <span className="text-sm truncate">{truncate(session.summary, 15)}</span>
                <span className="hidden group-hover:inline text-xs text-gray-400 dark:text-gray-500 whitespace-nowrap ml-auto">
                  {formatTime(session.lastModified)}
                </span>
              </div>
            ))}
            {count === 0 && (
              <p className="px-3 py-2 text-xs text-gray-400 dark:text-gray-500">暂无对话</p>
            )}
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}

export default TaskTree
