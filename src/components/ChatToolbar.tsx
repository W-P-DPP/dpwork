import { useState, useRef } from 'react'
import { Paperclip, Zap, Bot, Upload, Wand2, Wrench, ChevronRight } from 'lucide-react'
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'

// ======================== Types ========================

export interface ModelOption {
  /** 模型标识符（如 claude-sonnet-5） */
  value: string
  /** 展示名称 */
  displayName: string
  /** 能力描述 */
  description?: string
  /** 是否支持 effort 等级 */
  supportsEffort?: boolean
  /** 是否支持 fast mode */
  supportsFastMode?: boolean
  /** 是否支持 adaptive thinking */
  supportsAdaptiveThinking?: boolean
}

export interface ModeOption {
  /** 模式标识符 */
  value: string
  /** 展示名称 */
  displayName: string
  /** 模式说明 */
  description?: string
}

export interface SkillOption {
  value: string
  displayName: string
  description?: string
}

export interface ToolOption {
  value: string
  displayName: string
  description?: string
}

// ======================== Defaults ========================

export const DEFAULT_MODELS: ModelOption[] = [
  {
    value: 'claude-opus-5',
    displayName: 'Opus 5',
    description: '最强大的模型，适合复杂分析与代码生成',
    supportsEffort: true,
    supportsFastMode: true,
    supportsAdaptiveThinking: true,
  },
  {
    value: 'claude-sonnet-5',
    displayName: 'Sonnet 5',
    description: '平衡性能与速度',
    supportsEffort: true,
    supportsFastMode: true,
    supportsAdaptiveThinking: true,
  },
  {
    value: 'claude-fable-5',
    displayName: 'Fable 5',
    description: '轻量快速，适合日常任务',
    supportsEffort: false,
    supportsFastMode: true,
    supportsAdaptiveThinking: false,
  },
  {
    value: 'claude-haiku-4-5-20251001',
    displayName: 'Haiku 4.5',
    description: '最快响应，适合简单任务',
    supportsEffort: false,
    supportsFastMode: false,
    supportsAdaptiveThinking: false,
  },
]

export const DEFAULT_MODES: ModeOption[] = [
  {
    value: 'default',
    displayName: '默认',
    description: '标准推理模式',
  },
  {
    value: 'fast',
    displayName: '快速',
    description: '更快的输出速度',
  },
  {
    value: 'auto',
    displayName: '自动',
    description: 'Claude 自主决定思考深度',
  },
]

// export const DEFAULT_TOOLS: ToolOption[] = [
//   { value: 'Read', displayName: 'Read', description: '读取文件' },
//   { value: 'Write', displayName: 'Write', description: '写入文件' },
//   { value: 'Edit', displayName: 'Edit', description: '编辑文件' },
//   { value: 'Glob', displayName: 'Glob', description: '文件模式匹配' },
//   { value: 'Grep', displayName: 'Grep', description: '内容搜索' },
//   { value: 'Bash', displayName: 'Bash', description: '执行命令' },
//   { value: 'WebSearch', displayName: 'WebSearch', description: '网络搜索' },
//   { value: 'WebFetch', displayName: 'WebFetch', description: '获取网页内容' },
// ]

// ======================== Props ========================

interface ChatToolbarProps {
  /** 当前选中的模型 */
  selectedModel?: string
  /** 当前选中的模式 */
  selectedMode?: string
  /** 可用模型列表 */
  models?: ModelOption[]
  /** 可用模式列表 */
  modes?: ModeOption[]
  /** 可用技能列表 */
  skills?: SkillOption[]
  /** 可用工具列表 */
  tools?: ToolOption[]
  /** 模型切换回调 */
  onModelChange?: (model: string) => void
  /** 模式切换回调 */
  onModeChange?: (mode: string) => void
  /** 技能选择回调 */
  onSkillSelect?: (skill: string) => void
  /** 工具选择回调 */
  onToolSelect?: (tool: string) => void
  /** 前往工具市场回调 */
  onNavigateMarket?: () => void
  /** 文件选择回调 */
  onFileSelect?: (files: FileList) => void
  /** 是否禁用 */
  disabled?: boolean
  /** 额外的 className */
  className?: string
}

// ======================== Component ========================

/**
 * 聊天工具栏
 *
 * 位于输入框下方，包含扩展（上传文件）、模式切换、模型切换三个功能按钮，
 * 均以图标展示，点击时通过 Popover 展示对应功能。
 */
function ChatToolbar({
  selectedModel = DEFAULT_MODELS[0].value,
  selectedMode = DEFAULT_MODES[0].value,
  models = DEFAULT_MODELS,
  modes = DEFAULT_MODES,
  skills = [],
  tools = [],
  onModelChange,
  onModeChange,
  onSkillSelect,
  onToolSelect,
  onNavigateMarket,
  onFileSelect,
  disabled = false,
  className,
}: ChatToolbarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ---- 扩展 popover 状态 ----
  const [extOpen, setExtOpen] = useState(false)

  // ---- 模式 popover 状态 ----
  const [modeOpen, setModeOpen] = useState(false)

  // ---- 模型 popover 状态 ----
  const [modelOpen, setModelOpen] = useState(false)

  // ---- 技能 popover 状态 ----
  const [skillOpen, setSkillOpen] = useState(false)
  const skillTimerRef = useRef<ReturnType<typeof setTimeout>>()

  // ---- 工具 popover 状态 ----
  const [toolOpen, setToolOpen] = useState(false)
  const toolTimerRef = useRef<ReturnType<typeof setTimeout>>()

  const handleSkillEnter = () => {
    clearTimeout(skillTimerRef.current)
    setSkillOpen(true)
  }
  const handleSkillLeave = () => {
    skillTimerRef.current = setTimeout(() => setSkillOpen(false), 150)
  }
  const handleToolEnter = () => {
    clearTimeout(toolTimerRef.current)
    setToolOpen(true)
  }
  const handleToolLeave = () => {
    toolTimerRef.current = setTimeout(() => setToolOpen(false), 150)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFileSelect?.(e.target.files)
      setExtOpen(false)
      // 重置 input，允许重复选择同一文件
      e.target.value = ''
    }
  }

  const currentModel = models.find((m) => m.value === selectedModel)
  const currentMode = modes.find((m) => m.value === selectedMode)

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {/* ======== 扩展按钮 ======== */}
      <Popover open={extOpen} onOpenChange={setExtOpen}>
        <PopoverTrigger
          disabled={disabled}
          className={cn(
            'flex items-center justify-center size-8 rounded-md text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400',
            extOpen && 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
          )}
          // aria-label="扩展功能"
          // title="扩展功能"
        >
          <Paperclip className="size-4" />
        </PopoverTrigger>
        <PopoverContent className="w-56">
          {/* <PopoverHeader>
            <PopoverTitle>扩展功能</PopoverTitle>
          </PopoverHeader> */}
          <div className="flex flex-col gap-1">
            <button
              className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="size-4" />
              <span>上传文件</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleFileChange}
              multiple
            />

            {/* 技能选择器 */}
            <Popover open={skillOpen} onOpenChange={setSkillOpen}>
              <PopoverTrigger
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer w-full"
                onMouseEnter={handleSkillEnter}
                onMouseLeave={handleSkillLeave}
              >
                <Wand2 className="size-4" />
                <span className="flex-1 text-left">技能</span>
                <ChevronRight className="size-3.5 shrink-0 text-gray-400" />
              </PopoverTrigger>
              <PopoverContent
                className="w-56"
                side="right"
                align="start"
                sideOffset={8}
                onMouseEnter={handleSkillEnter}
                onMouseLeave={handleSkillLeave}
              >
                <div className="flex flex-col gap-0.5 max-h-60 overflow-y-auto">
                  {skills.length === 0 ? (
                    <span className="px-2 py-3 text-xs text-gray-400">暂无可用技能</span>
                  ) : (
                    skills.map((skill) => (
                      <button
                        key={skill.value}
                        className="flex flex-col rounded-md px-2 py-1.5 text-left transition-colors cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50"
                        onClick={() => {
                          onSkillSelect?.(skill.value)
                          setSkillOpen(false)
                          setExtOpen(false)
                        }}
                      >
                        <span className="text-sm text-gray-700 dark:text-gray-300">
                          {skill.displayName}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </PopoverContent>
            </Popover>

            {/* 工具选择器 */}
            <Popover open={toolOpen} onOpenChange={setToolOpen}>
              <PopoverTrigger
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer w-full"
                onMouseEnter={handleToolEnter}
                onMouseLeave={handleToolLeave}
              >
                <Wrench className="size-4" />
                <span className="flex-1 text-left">工具</span>
                <ChevronRight className="size-3.5 shrink-0 text-gray-400" />
              </PopoverTrigger>
              <PopoverContent
                className="w-56"
                side="right"
                align="start"
                sideOffset={8}
                onMouseEnter={handleToolEnter}
                onMouseLeave={handleToolLeave}
              >
                {/* <PopoverHeader>
                  <PopoverTitle>选择工具</PopoverTitle>
                </PopoverHeader> */}
                <div className="flex flex-col gap-0.5 max-h-60 overflow-y-auto">
                  {tools.length?tools.map((tool) => (
                    <button
                      key={tool.value}
                      className="flex flex-col rounded-md px-2 py-1.5 text-left transition-colors cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800/50"
                      onClick={() => {
                        onToolSelect?.(tool.value)
                        setToolOpen(false)
                        setExtOpen(false)
                      }}
                    >
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {tool.displayName}
                      </span>
                      {/* {tool.description && (
                        <span className="text-[11px] text-gray-400 dark:text-gray-500">
                          {tool.description}
                        </span>
                      )} */}
                    </button>
                  )):(
                    <Button onClick={onNavigateMarket}>前往工具市场</Button>
                  )}
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </PopoverContent>
      </Popover>

      {/* ======== 模式按钮 ======== */}

      {/* ======== 模式按钮 ======== */}
      <Popover open={modeOpen} onOpenChange={setModeOpen}>
        <PopoverTrigger
          disabled={disabled}
          className={cn(
            'flex items-center gap-1 rounded-md px-2 h-8 text-xs text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400',
            modeOpen && 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
          )}
          aria-label="切换模式"
          title="切换模式"
        >
          <Zap className="size-4" />
          <span className="hidden sm:inline">{currentMode?.displayName ?? '默认'}</span>
        </PopoverTrigger>
        <PopoverContent className="w-48">
          <PopoverHeader>
            <PopoverTitle>推理模式</PopoverTitle>
          </PopoverHeader>
          <div className="flex flex-col gap-0.5">
            {modes.map((mode) => (
              <button
                key={mode.value}
                className={cn(
                  'flex flex-col rounded-md px-2 py-1.5 text-left transition-colors cursor-pointer',
                  selectedMode === mode.value
                    ? 'bg-gray-100 dark:bg-gray-800'
                    : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
                )}
                onClick={() => {
                  onModeChange?.(mode.value)
                  setModeOpen(false)
                }}
              >
                <span
                  className={cn(
                    'text-sm',
                    selectedMode === mode.value
                      ? 'text-gray-900 dark:text-gray-100 font-medium'
                      : 'text-gray-700 dark:text-gray-300'
                  )}
                >
                  {mode.displayName}
                </span>
                {mode.description && (
                  <span className="text-[11px] text-gray-400 dark:text-gray-500">
                    {mode.description}
                  </span>
                )}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>

      {/* ======== 模型切换按钮 ======== */}
      <Popover open={modelOpen} onOpenChange={setModelOpen}>
        <PopoverTrigger
          disabled={disabled}
          className={cn(
            'flex items-center gap-1 rounded-md px-2 h-8 text-xs text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 transition-colors',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400',
            modelOpen && 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300'
          )}
          aria-label="切换模型"
          title="切换模型"
        >
          <Bot className="size-4" />
          <span className="hidden sm:inline">{currentModel?.displayName ?? 'Opus 5'}</span>
        </PopoverTrigger>
        <PopoverContent className="w-56">
          <PopoverHeader>
            <PopoverTitle>选择模型</PopoverTitle>
          </PopoverHeader>
          <div className="flex flex-col gap-0.5">
            {models.map((model) => (
              <button
                key={model.value}
                className={cn(
                  'flex flex-col rounded-md px-2 py-1.5 text-left transition-colors cursor-pointer',
                  selectedModel === model.value
                    ? 'bg-gray-100 dark:bg-gray-800'
                    : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
                )}
                onClick={() => {
                  onModelChange?.(model.value)
                  setModelOpen(false)
                }}
              >
                <span
                  className={cn(
                    'text-sm',
                    selectedModel === model.value
                      ? 'text-gray-900 dark:text-gray-100 font-medium'
                      : 'text-gray-700 dark:text-gray-300'
                  )}
                >
                  {model.displayName}
                </span>
                {model.description && (
                  <span className="text-[11px] text-gray-400 dark:text-gray-500">
                    {model.description}
                  </span>
                )}
              </button>
            ))}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  )
}

export default ChatToolbar
