import { useState, useMemo } from 'react'
import { useChatStore } from '@/store/chat'
import type { SessionMessage } from '@anthropic-ai/claude-agent-sdk'
import { marked } from 'marked'
import {
  Collapsible,
  CollapsibleTrigger,
  CollapsibleContent,
} from '@/components/ui/collapsible'

/**
 * 从 user 消息的 content 中提取用户实际输入的纯文本
 * 过滤掉系统自动注入的 IDE 上下文（如 <ide_opened_file> <ide_selection>）
 * content 可能是 string 或 Array<{type:'text', text:string} | ...>
 */
function extractUserText(msg: SessionMessage): string {
  const m = msg.message as any
  if (!m) return ''
  if (typeof m.content === 'string') return m.content
  if (Array.isArray(m.content)) {
    return m.content
      .filter((block: any) => {
        if (block.type !== 'text' || !block.text) return false
        // 过滤系统注入的 IDE 上下文
        if (/^<ide_(opened_file|selection)/.test(block.text.trim())) return false
        return true
      })
      .map((block: any) => block.text)
      .join('\n')
  }
  return JSON.stringify(m, null, 2)
}

/** 获取 content blocks 数组，兼容 string 类型 */
function getBlocks(msg: SessionMessage): any[] {
  const m = msg.message as any
  if (!m) return []
  if (typeof m.content === 'string') return [{ type: 'text', text: m.content }]
  if (Array.isArray(m.content)) return m.content
  return []
}

/** 判断 user 消息是否为 agent 工具循环自动产生的（如 tool_result） */
function isSyntheticUser(msg: SessionMessage): boolean {
  // parent_tool_use_id 是 SessionMessage 的顶层字段，非 null 说明是工具调用结果
  return !!(msg.parent_tool_use_id || (msg as any).isSynthetic)
}

function ThinkingBlock({ text }: { text: string }) {
  const [open, setOpen] = useState(false)

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 transition-colors cursor-pointer select-none">
        <span className="transition-transform duration-200" style={{ transform: open ? 'rotate(90deg)' : 'rotate(0deg)' }}>
          ›
        </span>
        <span>思考过程</span>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="mt-1 ml-4 pl-3 py-2 border-l-2 border-gray-300 dark:border-gray-600 text-xs text-gray-500 dark:text-gray-400 whitespace-pre-wrap break-words leading-relaxed">
          {text}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function Markdown({ text }: { text: string }) {
  const html = useMemo(() => marked.parse(text) as string, [text])
  return (
    <div
      className="markdown-body break-words"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

function AssistantBlock({ block }: { block: any }) {
  switch (block.type) {
    case 'text':
      if (!block.text) return null
      return <Markdown text={block.text} />

    case 'thinking':
      if (!block.thinking) return null
      return <ThinkingBlock text={block.thinking} />

    case 'tool_use':
    case 'mcp_tool_use':
    case 'server_tool_use': {
      const input = block.input as Record<string, unknown> | undefined
      const filePath = (input?.file_path as string) ?? (input?.filePath as string)
      return (
        <div className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1.5 flex-wrap">
          <span>🔧</span>
          <span className="font-medium">{block.name}</span>
          {filePath && (
            <span className="font-mono text-[11px] text-gray-400 dark:text-gray-500">
              {filePath}
            </span>
          )}
        </div>
      )
    }

    default:
      return null
  }
}

function Chat() {
  const { messages, currentSession } = useChatStore()

  return (
    <div className="flex flex-col h-full">
      {/* 会话标题 */}
      <div className="shrink-0 px-4 py-3 border-b border-gray-200 dark:border-gray-800">
        <h2 className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
          {currentSession?.summary ?? '--'}
        </h2>
      </div>

      {/* 消息展示区 */}
      <div className="flex-1 overflow-y-auto p-4">
        {messages.length > 0 ? (
          <div className="flex flex-col gap-4 max-w-3xl mx-auto">
            {messages
              .filter((msg) => msg.type === 'user' || msg.type === 'assistant')
              .map((msg) => {
                const isUser = msg.type === 'user'

                if (isUser) {
                  const text = extractUserText(msg)
                  if (!text) return null

                  // agent 工具循环自动产生的消息（tool_result）
                  if (isSyntheticUser(msg)) {
                    return (
                      <div
                        key={msg.uuid}
                        className="flex justify-start"
                      >
                        <div className="max-w-[85%] border border-gray-200 dark:border-gray-700 rounded-lg px-3 py-2 text-xs text-gray-500 dark:text-gray-400">
                          <p className="whitespace-pre-wrap break-words line-clamp-6">{text}</p>
                        </div>
                      </div>
                    )
                  }

                  // 用户手动输入
                  return (
                    <div
                      key={msg.uuid}
                      className="flex justify-end"
                    >
                      <div className="max-w-[70%] bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-l-2xl rounded-tr-2xl px-4 py-3 text-sm">
                        <p className="whitespace-pre-wrap break-words">{text}</p>
                      </div>
                    </div>
                  )
                }

                // 助手消息
                const blocks = getBlocks(msg)
                if (blocks.length === 0) return null

                return (
                  <div
                    key={msg.uuid}
                    className="flex justify-start"
                  >
                    <div className="max-w-[85%] text-sm text-gray-900 dark:text-gray-100 flex flex-col gap-2">
                      {blocks.map((block: any, i: number) => (
                        <AssistantBlock key={i} block={block} />
                      ))}
                    </div>
                  </div>
                )
              })}
          </div>
        ) : (
          <div className="flex items-center justify-center h-full text-gray-400">
            暂无消息
          </div>
        )}
      </div>
    </div>
  )
}

export default Chat