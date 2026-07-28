import { ArrowUp, Sparkles } from 'lucide-react'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import ChatToolbar, {
  type ModelOption,
  type ModeOption,
} from '@/components/ChatToolbar'

interface ChatInputProps {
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
 */
function ChatInput({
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
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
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
        <div className="relative flex flex-col bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl shadow-sm px-4 py-3">
          {/* 输入区 */}
          <Textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            rows={5}
            disabled={disabled}
            className="flex-1 border-0 shadow-none resize-none field-sizing-content min-h-[100px] max-h-60 overflow-y-auto bg-transparent text-sm placeholder:text-gray-400 focus-visible:ring-0 focus-visible:ring-offset-0 py-0 px-0"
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
