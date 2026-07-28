import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible'

interface Conversation {
  id: string
  title: string
}

function TaskTree() {
  const [conversations, setConversations] = useState<Conversation[]>([])
  const [open, setOpen] = useState(true)
  const count = conversations.length

  const handleAdd = () => {
    setConversations(prev => [
      ...prev,
      { id: crypto.randomUUID(), title: '测试对话' },
    ])
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-y-auto">
      {/* 新建任务按钮 */}
      <Button
        variant="ghost"
        size="sm"
        className="justify-start gap-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
        onClick={handleAdd}
      >
        <Plus className="h-4 w-4" />
        <span>新建任务</span>
        {count > 0 && (
          <span className="ml-auto text-xs bg-[#EBEBEB] dark:bg-gray-800 px-1.5 py-0.5 rounded">
            {count}
          </span>
        )}
      </Button>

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
            {conversations.map(conv => (
              <div
                key={conv.id}
                className="sidebar-link flex items-center gap-3 px-3 py-2 rounded-[8px] text-sm text-gray-500 dark:text-gray-500"
              >
                <span className="text-base">💬</span>
                <span className="text-sm truncate">{conv.title}</span>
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
