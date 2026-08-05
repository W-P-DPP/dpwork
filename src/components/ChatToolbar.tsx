import { useState, useRef } from 'react'
import { Paperclip, Bot, Upload, Wand2, Wrench, ChevronRight, ShieldOff, ShieldCheck, ShieldQuestion, FilePen, Unlock, ClipboardList } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
} from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'
import type {NAPP} from "~/type/App"
import  {DEFAULT_PERMISSION} from "~/shared/constant/App"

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





// ======================== 权限模式样式 ========================
// 每种权限模式在选中时展示不同的背景与图标，便于用户一眼识别当前模式
const PERMISSION_STYLES: Record<
  string,
  {
    icon: LucideIcon
    /** 按钮常规态样式 */
    button: string
    /** popover 展开态样式 */
    open: string
    /** 无障碍标签 */
    label: string
    /** 悬浮提示 */
    title: string
  }
> = {
  default: {
    icon: ShieldQuestion,
    button:
      'text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300',
    open: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300',
    label: '权限模式：default（每次编辑前请求批准）',
    title: 'default：每次编辑前都会请求批准',
  },
  acceptEdits: {
    icon: FilePen,
    button:
      'bg-green-50 dark:bg-green-950 text-green-700 dark:text-green-300 hover:bg-green-100 dark:hover:bg-green-900',
    open: 'bg-green-100 dark:bg-green-900',
    label: '权限模式：acceptEdits（自动批准编辑）',
    title: 'acceptEdits：自动批准文件操作，无需提示',
  },
  dontAsk: {
    icon: ShieldOff,
    button:
      'bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900',
    open: 'bg-amber-100 dark:bg-amber-900',
    label: '权限模式：dontAsk（自动拒绝）',
    title: 'dontAsk：未预批准的操作会被自动拒绝',
  },
  bypassPermissions: {
    icon: Unlock,
    button:
      'bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900',
    open: 'bg-red-100 dark:bg-red-900',
    label: '权限模式：bypassPermissions（完全放行）',
    title: 'bypassPermissions：自动批准所有工具使用，无需提示',
  },
  plan: {
    icon: ClipboardList,
    button:
      'bg-violet-50 dark:bg-violet-950 text-violet-700 dark:text-violet-300 hover:bg-violet-100 dark:hover:bg-violet-900',
    open: 'bg-violet-100 dark:bg-violet-900',
    label: '权限模式：plan（计划模式）',
    title: 'plan：先探索并给出计划，再执行编辑',
  },
  auto: {
    icon: ShieldCheck,
    button:
      'bg-blue-50 dark:bg-blue-950 text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900',
    open: 'bg-blue-100 dark:bg-blue-900',
    label: '权限模式：auto（自动判断）',
    title: 'auto：模型分类器自动批准安全操作、拒绝有风险的操作',
  },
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
  selectedPermission = DEFAULT_PERMISSION[0].name,
  models = DEFAULT_MODELS,
  permission = DEFAULT_PERMISSION,
  skills = [],
  tools = [],
  onModelChange,
  onPermissionChange,
  onSkillSelect,
  onToolSelect,
  onNavigateMarket,
  onFileSelect,
  disabled = false,
  className,
  showUpload = true,
  showSkill = true,
  showTool = true,
  showPermission = true,
  showModel = true,
}: NAPP.ChatToolbarProps) {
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
  const currentPermission = permission.find((p) => p.name === selectedPermission)

  // 按当前权限模式取图标与背景样式；未知值回退到 default
  const permissionStyle = PERMISSION_STYLES[selectedPermission] ?? PERMISSION_STYLES.default
  const PermissionIcon = permissionStyle.icon

  // 扩展按钮是否整体显示：上传/技能/工具任一可见即可
  const showExtend = showUpload || showSkill || showTool

  // 全部控件都隐藏时整条工具栏不渲染（hooks 已全部在顶部声明，此处可安全提前返回）
  if (!showExtend && !showPermission && !showModel) return null

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {/* ======== 扩展按钮（上传/技能/工具任一可见才显示） ======== */}
      {showExtend && (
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
              {showUpload && (
                <>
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
                </>
              )}

              {/* 技能选择器 */}
              {showSkill && (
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
              )}

              {/* 工具选择器 */}
              {showTool && (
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
              )}
            </div>
          </PopoverContent>
        </Popover>
      )}

      {/* ======== 权限模式按钮 ======== */}
      {showPermission && (
        <Popover open={modeOpen} onOpenChange={setModeOpen}>
          <PopoverTrigger
            disabled={disabled}
            className={cn(
              'flex items-center gap-1 rounded-md px-2 h-8 text-xs transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400',
              permissionStyle.button,
              modeOpen && permissionStyle.open
            )}
            aria-label={permissionStyle.label}
            title={permissionStyle.title}
          >
            <PermissionIcon className="size-4" />
            <span className="hidden sm:inline">{currentPermission?.name}</span>
          </PopoverTrigger>
          <PopoverContent className="w-56">
            <PopoverHeader>
              <PopoverTitle>权限模式</PopoverTitle>
            </PopoverHeader>
            <div className="flex flex-col gap-0.5">
              {permission.map((p) => (
                <button
                  key={p.name}
                  className={cn(
                    'flex flex-col rounded-md px-2 py-1.5 text-left transition-colors cursor-pointer',
                    selectedPermission === p.name
                      ? 'bg-gray-100 dark:bg-gray-800'
                      : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
                  )}
                  onClick={() => {
                    onPermissionChange?.(p.name)
                    setModeOpen(false)
                  }}
                >
                  <span
                    className={cn(
                      'text-sm',
                      selectedPermission === p.name
                        ? 'text-gray-900 dark:text-gray-100 font-medium'
                        : 'text-gray-700 dark:text-gray-300'
                    )}
                  >
                    {p.name}
                  </span>
                  {p.description && (
                    <span className="text-[11px] text-gray-400 dark:text-gray-500">
                      {p.description}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
      )}

      {/* ======== 模型切换按钮 ======== */}
      {showModel && (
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
      )}
    </div>
  )
}

export default ChatToolbar
