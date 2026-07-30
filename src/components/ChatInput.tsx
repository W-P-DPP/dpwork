import { useState, useRef, useEffect, useCallback } from 'react'
import { ArrowUp, Sparkles } from 'lucide-react'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import ChatToolbar, {
  type ModelOption,
  type ModeOption,
} from '@/components/ChatToolbar'
import SlashCommandPalette, {
  type CommandItemData,
} from '@/components/SlashCommandPalette'

interface ChatInputProps {
  rows?: number
  /** 输入框的值 */
  value: string
  /** 输入值变更回调 */
  onChange: (value: string) => void
  /** 发送消息回调 */
  onSend: () => void
  /** 输入框占位文本 */
  placeholder?: string
  /** 是否禁用（如加载中） */
  disabled?: boolean
  /** 额外的 className */
  className?: string

  // ---- 工具栏相关 ----

  /** 当前选中的模型 */
  selectedModel?: string
  /** 当前选中的模式 */
  selectedMode?: string
  /** 可用模型列表 */
  models?: ModelOption[]
  /** 可用模式列表 */
  modes?: ModeOption[]
  /** 模型切换回调 */
  onModelChange?: (model: string) => void
  /** 模式切换回调 */
  onModeChange?: (mode: string) => void
  /** 文件选择回调 */
  onFileSelect?: (files: FileList) => void
  /** 优化提示词回调 */
  onOptimize?: () => void
}

/**
 * 聊天输入框
 *
 * 支持 Enter 发送、Shift+Enter 换行，底部带工具栏（扩展、模式、模型切换）和发送按钮。
 * 当用户输入 "/" 时自动弹出指令面板，支持搜索过滤、键盘导航和点击选择。
 */
function ChatInput({
  rows,
  value,
  onChange,
  onSend,
  placeholder,
  disabled = false,
  className,
  selectedModel,
  selectedMode,
  models,
  modes,
  onModelChange,
  onModeChange,
  onFileSelect,
  onOptimize,
}: ChatInputProps) {
  // ---- 指令列表 ----
  const [commands, setCommands] = useState<CommandItemData[]>([])
  const [commandsLoaded, setCommandsLoaded] = useState(false)

  // ---- 斜杠指令状态 ----
  const [slashOpen, setSlashOpen] = useState(false)
  const [slashQuery, setSlashQuery] = useState('')
  const slashStartRef = useRef(-1) // "/" 在 value 中的位置

  // ---- refs ----
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const paletteRef = useRef<HTMLDivElement>(null)

  // ---- 加载指令列表 ----
  useEffect(() => {
    window.claude
      .supportedCommands()
      .then((cmds) =>
        setCommands(
          cmds.map((c) => ({
            name: c.name,
            description: c.description,
            argumentHint: c.argumentHint,
            aliases: c.aliases,
          }))
        )
      )
      .catch(() => setCommands([]))
      .finally(() => setCommandsLoaded(true))
  }, [])

  // ---- 检测 / 输入 ----
  const detectSlash = useCallback(
    (newValue: string) => {
      if (!commandsLoaded || commands.length === 0) return

      const cursorPos = textareaRef.current?.selectionStart ?? newValue.length
      const textBeforeCursor = newValue.slice(0, cursorPos)
      const lineStart = textBeforeCursor.lastIndexOf('\n') + 1
      const currentLine = textBeforeCursor.slice(lineStart)
      const match = currentLine.match(/^\/(\S*)$/)

      if (match) {
        slashStartRef.current = lineStart
        setSlashQuery(match[1] ?? '')
        setSlashOpen(true)
      } else {
        slashStartRef.current = -1
        setSlashOpen(false)
      }
    },
    [commandsLoaded, commands.length]
  )

  // ---- 输入变更 ----
  const handleChange = (newValue: string) => {
    onChange(newValue)
    detectSlash(newValue)
  }

  // ---- 光标/焦点变化（点击、键盘移动后重新检测） ----
  const handleCursorChange = useCallback(() => {
    detectSlash(value)
  }, [value, detectSlash])

  // ---- 选中指令 ----
  const handleCommandSelect = (commandText: string) => {
    const slashStart = slashStartRef.current
    const cursorPos = textareaRef.current?.selectionStart ?? value.length

    if (slashStart >= 0) {
      const before = value.slice(0, slashStart)
      const after = value.slice(cursorPos)
      const newValue = before + commandText + after
      onChange(newValue)
    }

    setSlashOpen(false)
    slashStartRef.current = -1

    // 焦点回到 textarea，光标定位在插入文本之后
    requestAnimationFrame(() => {
      textareaRef.current?.focus()
      if (slashStart >= 0) {
        const newCursorPos = slashStart + commandText.length
        textareaRef.current?.setSelectionRange(newCursorPos, newCursorPos)
      }
    })
  }

  // ---- 关闭指令面板 ----
  const handleClosePalette = useCallback(() => {
    setSlashOpen(false)
    slashStartRef.current = -1
    requestAnimationFrame(() => {
      textareaRef.current?.focus()
    })
  }, [])

  // ---- 键盘处理 ----
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // 面板打开时：不拦截 — 焦点在 CommandInput，键盘事件由它处理
    if (slashOpen) {
      if (e.key === 'Escape') {
        e.preventDefault()
        handleClosePalette()
      }
      // Enter 等由 CommandInput 处理
      return
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      if (value.trim() && !disabled) {
        onSend()
      }
    }
  }

  const canSend = value.trim() && !disabled

  return (
    <div className={cn('w-full pb-4 px-4', className)}>
      <div className="mx-auto w-[70%]">
        <div
          ref={containerRef}
          className="relative flex flex-col bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl shadow-sm px-4 py-3"
        >
          {/* ======== 斜杠指令面板 ======== */}
          {slashOpen && (
            <div
              ref={paletteRef}
              className="absolute bottom-full left-0 mb-2 w-80 max-h-72 z-50"
            >
              <SlashCommandPalette
                commands={commands}
                initialQuery={slashQuery}
                onSelect={handleCommandSelect}
              />
            </div>
          )}

          {/* 输入区 */}
          <Textarea
            ref={textareaRef}
            value={value}
            onChange={(e) => handleChange(e.target.value)}
            onKeyDown={handleKeyDown}
            onClick={handleCursorChange}
            onKeyUp={handleCursorChange}
            placeholder={placeholder}
            rows={rows || 5}
            disabled={disabled}
            className="flex-1 border-0 shadow-none resize-none max-h-60 overflow-y-auto bg-transparent text-sm placeholder:text-gray-400 focus-visible:ring-0 focus-visible:ring-offset-0 py-0 px-0"
          />

          {/* 底部：工具栏 + 发送按钮 */}
          <div className="flex items-center justify-between mt-2">
            <ChatToolbar
              selectedModel={selectedModel}
              selectedMode={selectedMode}
              models={models}
              modes={modes}
              onModelChange={onModelChange}
              onModeChange={onModeChange}
              onFileSelect={onFileSelect}
              disabled={disabled}
            />

            <div className="flex items-center gap-1">
              <button
                disabled={disabled}
                className="shrink-0 flex items-center justify-center size-8 rounded-md text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
                aria-label="优化提示词"
                title="优化提示词"
                onClick={() => onOptimize?.()}
              >
                <Sparkles className="size-4" />
              </button>

              <button
                onClick={onSend}
                disabled={!canSend}
                className={cn(
                  'shrink-0 flex items-center justify-center w-8 h-8 rounded-full transition-colors',
                  canSend
                    ? 'bg-gray-800 dark:bg-gray-200 text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-300'
                    : 'bg-gray-200 dark:bg-gray-800 text-gray-400 cursor-not-allowed'
                )}
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ChatInput
