import { useState, useRef, useCallback, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowUp, Sparkles, X } from 'lucide-react'
import { Textarea } from '@/components/ui/textarea'
import { Spinner } from '@/components/ui/spinner'
import { cn } from '@/lib/utils'
import ChatToolbar from '@/components/ChatToolbar'
import SlashCommandPalette, {
  fuzzyMatch
} from '@/components/SlashCommandPalette'
import { useCommandsStore } from '@/store/commands'
import { BUILTIN_NAMES } from '~/shared/constant'
import { DEFAULT_PERMISSION, DEFAULT_CHAT_CONFIG } from '~/shared/constant/App'
import type {NAPP} from "~/type/App"
import { useChatStore } from '@/store/chat'
import type { UseAnthropic } from '~/type/useAnthropic'


function ChatInput({
  rows,
  value,
  onChange,
  onSend,
  placeholder,
  disabled = false,
  streaming = false,
  onStop,
  showToolbar = true,
  showSend = true,
  showOptimize = true,
  showUpload = true,
  showSkill = true,
  showTool = true,
  showPermission = true,
  showModel = true,
  fluid = false,
  className,
  selectedModel,
  selectedPermission: selectedPermissionProp,
  models,
  modes,
  onModelChange,
  onPermissionChange,
  onFileSelect,
  onOptimize,
}: NAPP.ChatInputProps) {
  // ---- 订阅 store：外部 setChatConfig（批准计划 / 拒绝横幅切模式）时权限按钮实时同步 ----
  const permissionMode = useChatStore((s) => s.chatConfig?.options?.permissionMode)
  const selectedPermission = permissionMode ?? selectedPermissionProp ?? DEFAULT_PERMISSION[0].name
  const setChatConfig = useChatStore((s) => s.setChatConfig)
  const clearDeniedItems = useChatStore((s) => s.clearDeniedItems)

  // ---- 权限切换处理 ----
  const handlePermissionChange = (permission: string) => {
    onPermissionChange?.(permission)
    const current = useChatStore.getState().chatConfig
    setChatConfig({
      prompt: current?.prompt ?? '',
      options: {
        ...(current?.options ?? {}),
        permissionMode: permission as UseAnthropic.TPermissionModels,
      },
    })
    // 切离会产生自动拒绝记录的模式（dontAsk / auto）时清空残留横幅
    if (permission !== 'dontAsk' && permission !== 'auto') {
      clearDeniedItems()
    }
  }

  // ---- 把技能名写入 chatConfig.options.skills（数组、去重） ----
  const writeSkillToConfig = (name: string) => {
    const current = useChatStore.getState().chatConfig
    const currentSkills = current?.options?.skills
    const base = Array.isArray(currentSkills) ? currentSkills : []
    if (base.includes(name)) return
    setChatConfig({
      ...(current ?? DEFAULT_CHAT_CONFIG),
      options: {
        ...(current?.options ?? DEFAULT_CHAT_CONFIG.options),
        skills: [...base, name],
      },
    })
  }

  // ---- 技能选择：UI chip + 写入配置 ----
  const handleSkillSelect = (skill: string) => {
    // UI chip（去重）
    setSelectedTags((prev) => (prev.includes(skill) ? prev : [...prev, skill]))
    // 去掉 / 前缀，匹配 SDK 技能名（SKILL.md name / 目录名）
    writeSkillToConfig(skill.replace(/^\//, ''))
  }
  // ---- 从 store 读取指令列表 ----
  const commands = useCommandsStore((s) => s.commands)
  const commandsLoaded = useCommandsStore((s) => s.loaded)
  const skillOptions = useCommandsStore((s) => s.skills)

  // ---- 斜杠指令状态 ----
  const [slashOpen, setSlashOpen] = useState(false)
  const [slashQuery, setSlashQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const slashStartRef = useRef(-1)

  // ---- 已选中的指令 tags ----
  const [selectedTags, setSelectedTags] = useState<string[]>([])

  // ---- 已选中的文件 ----
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])

  // ---- refs ----
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const paletteRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()

  // ---- 过滤后的指令列表（供 SlashCommandPalette 使用） ----
  const filteredCommands = useMemo(() => {
    const list = slashQuery
      ? commands.filter((cmd) => fuzzyMatch(slashQuery.toLowerCase(), cmd.name))
      : commands
    // 按内置优先排序，与 SlashCommandPalette 的分组渲染顺序一致
    return [...list].sort((a, b) => {
      const aIsBuiltin = BUILTIN_NAMES.has(a.name) ? 0 : 1
      const bIsBuiltin = BUILTIN_NAMES.has(b.name) ? 0 : 1
      return aIsBuiltin - bIsBuiltin
    })
  }, [commands, slashQuery])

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
        const newQuery = match[1] ?? ''
        slashStartRef.current = lineStart
        setSlashQuery((prev) => {
          if (prev !== newQuery) setSelectedIndex(0)
          return newQuery
        })
        setSlashOpen(true)
      } else {
        slashStartRef.current = -1
        setSlashOpen(false)
        setSelectedIndex(-1)
      }
    },
    [commandsLoaded, commands.length]
  )

  // ---- 输入变更 ----
  const handleChange = (newValue: string) => {
    onChange(newValue)
    detectSlash(newValue)
  }

  // ---- 光标/焦点变化 ----
  const handleCursorChange = useCallback(() => {
    detectSlash(value)
  }, [value, detectSlash])

  // ---- 选中指令 → 添加 tag，移除 /query，面板保持打开 ----
  const handleCommandSelect = (commandText: string) => {
    const slashStart = slashStartRef.current
    const cursorPos = textareaRef.current?.selectionStart ?? value.length

    if (slashStart >= 0) {
      const before = value.slice(0, slashStart)
      const after = value.slice(cursorPos)
      onChange(before + after)
    }

    setSelectedTags((prev) => [...prev, commandText.trim()])
    // 若选中项是自定义技能，同步写入 chatConfig.options.skills
    if (skillOptions.some((s) => s.value === commandText.trim())) {
      writeSkillToConfig(commandText.trim().replace(/^\//, ''))
    }
    slashStartRef.current = -1
    setSlashQuery('')
    setSelectedIndex(0)
    // 面板保持打开，允许继续选择更多指令
    requestAnimationFrame(() => textareaRef.current?.focus())
  }

  // ---- 移除 tag ----
  const handleRemoveTag = (index: number) => {
    const tag = selectedTags[index]
    setSelectedTags((prev) => prev.filter((_, i) => i !== index))
    if (tag) {
      const name = tag.replace(/^\//, '')
      const current = useChatStore.getState().chatConfig
      const currentSkills = current?.options?.skills
      if (Array.isArray(currentSkills) && currentSkills.includes(name)) {
        setChatConfig({
          ...(current ?? DEFAULT_CHAT_CONFIG),
          options: {
            ...(current?.options ?? DEFAULT_CHAT_CONFIG.options),
            skills: currentSkills.filter((s) => s !== name),
          },
        })
      }
    }
  }

  // ---- 文件选择 ----
  const handleFileSelect = (files: FileList) => {
    setSelectedFiles((prev) => [...prev, ...Array.from(files)])
    onFileSelect?.(files)
  }

  // ---- 移除文件 ----
  const handleRemoveFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index))
  }

  // ---- 关闭面板 ----
  const handleClosePalette = useCallback(() => {
    setSlashOpen(false)
    slashStartRef.current = -1
    setSelectedIndex(-1)
    requestAnimationFrame(() => textareaRef.current?.focus())
  }, [])

  // ---- 技能值集合，用于把技能 tag 从消息文本中排除 ----
  const skillTagSet = useMemo(() => new Set(skillOptions.map((s) => s.value)), [skillOptions])
  // 非技能指令 tag（会拼进消息文本）；技能 tag 仅经 options.skills 生效
  const cmdTags = selectedTags.filter((t) => !skillTagSet.has(t))

  // ---- 发送消息 ----
  const handleSend = () => {
    const text = value.trim()
    const fullMessage = [cmdTags.join(' '), text].filter(Boolean).join(' ')
    if (!fullMessage) return
    onChange('')
    // 技能 chip 保留（表示仍处于激活状态，可从配置移除）；指令 tag 清空
    setSelectedTags((prev) => prev.filter((t) => skillTagSet.has(t)))
    setSelectedFiles([])
    onSend?.(fullMessage)
  }

  // ---- 停止生成（点击转圈按钮中断对话） ----
  const handleStop = () => {
    onStop?.()
  }

  // ---- 键盘处理 ----
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashOpen) {
      const maxIndex = filteredCommands.length - 1

      switch (e.key) {
        case 'Escape':
          e.preventDefault()
          handleClosePalette()
          return
        case 'ArrowDown':
          e.preventDefault()
          setSelectedIndex((prev) => (prev < maxIndex ? prev + 1 : 0))
          return
        case 'ArrowUp':
          e.preventDefault()
          setSelectedIndex((prev) => (prev > 0 ? prev - 1 : maxIndex))
          return
        case 'Enter':
          if (!e.shiftKey && selectedIndex >= 0 && selectedIndex <= maxIndex) {
            e.preventDefault()
            handleCommandSelect(`/${filteredCommands[selectedIndex].name}`)
            return
          }
          return
        default:
          return
      }
    }

    if (e.key === 'Enter' && !e.shiftKey && showToolbar && showSend) {
      e.preventDefault()
      if (!disabled && (value.trim() || cmdTags.length > 0 || selectedFiles.length > 0)) {
        handleSend()
      }
    }
  }

  const canSend = !disabled && (value.trim() || cmdTags.length > 0 || selectedFiles.length > 0)

  return (
    <div className={cn('w-full pb-4 px-4', className)}>
      <div className={fluid ? 'w-full' : 'mx-auto w-[70%]'}>
        <div ref={containerRef} className="relative">
          {/* ======== 斜杠指令面板 ======== */}
          {slashOpen && (
            <div
              ref={paletteRef}
              className="absolute top-0 left-0 right-0 -translate-y-[calc(100%+0.5rem)] max-h-72 z-50 overflow-hidden rounded-xl border border-gray-200 dark:border-gray-700 shadow-lg"
            >
              <SlashCommandPalette
                commands={filteredCommands}
                selectedIndex={selectedIndex}
                onSelect={handleCommandSelect}
              />
            </div>
          )}

          {/* 输入区容器 */}
          <div className="flex flex-col bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-2xl shadow-sm px-4 py-3">
            {/* ======== Tag 栏 ======== */}
            {(selectedTags.length > 0 || selectedFiles.length > 0) && (
              <div className="flex flex-wrap gap-1.5 mb-2">
                {/* 指令 tags */}
                {selectedTags.map((tag, i) => (
                  <span
                    key={`cmd-${tag}-${i}`}
                    className="inline-flex items-center gap-1 rounded-md bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-800 px-2 py-0.5 text-xs font-medium text-blue-700 dark:text-blue-300"
                  >
                    {tag.replace(/^\//, '')}
                    <button
                      onClick={() => handleRemoveTag(i)}
                      className="ml-0.5 rounded-sm p-0.5 hover:bg-blue-200 dark:hover:bg-blue-800 cursor-pointer"
                      aria-label={`移除 ${tag}`}
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
                {/* 文件 tags */}
                {selectedFiles.map((file, i) => (
                  <span
                    key={`file-${file.name}-${i}`}
                    className="inline-flex items-center gap-1 rounded-md bg-green-50 dark:bg-green-950 border border-green-200 dark:border-green-800 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-300"
                  >
                    {file.name}
                    <button
                      onClick={() => handleRemoveFile(i)}
                      className="ml-0.5 rounded-sm p-0.5 hover:bg-green-200 dark:hover:bg-green-800 cursor-pointer"
                      aria-label={`移除 ${file.name}`}
                    >
                      <X className="size-3" />
                    </button>
                  </span>
                ))}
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
              placeholder={selectedTags.length > 0 || selectedFiles.length > 0 ? '输入补充说明...' : placeholder}
              rows={rows || 5}
              disabled={disabled}
              className="flex-1 border-0 shadow-none resize-none max-h-60 overflow-y-auto bg-transparent text-sm placeholder:text-gray-400 focus-visible:ring-0 focus-visible:ring-offset-0 py-0 px-0"
            />

            {/* 底部：工具栏 + 优化/发送按钮（showToolbar=false 时整块隐藏，仅作纯描述输入） */}
            {showToolbar && (
              <div className="flex items-center justify-between mt-2">
                <ChatToolbar
                  selectedModel={selectedModel}
                  selectedPermission={selectedPermission}
                  models={models}
                  modes={modes}
                  skills={skillOptions}
                  onModelChange={onModelChange}
                  onPermissionChange={handlePermissionChange}
                  onSkillSelect={handleSkillSelect}
                  onNavigateMarket={() => navigate('/mcp')}
                  onFileSelect={handleFileSelect}
                  disabled={disabled}
                  showUpload={showUpload}
                  showSkill={showSkill}
                  showTool={showTool}
                  showPermission={showPermission}
                  showModel={showModel}
                />

                {(showOptimize || showSend) && (
                  <div className="flex items-center gap-1">
                    {showOptimize && (
                      <button
                        disabled={disabled}
                        className="shrink-0 flex items-center justify-center size-8 rounded-md text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
                        aria-label="优化提示词"
                        title="优化提示词"
                        onClick={() => onOptimize?.()}
                      >
                        <Sparkles className="size-4" />
                      </button>
                    )}

                    {showSend && (
                      <button
                        onClick={streaming ? handleStop : handleSend}
                        disabled={!streaming && !canSend}
                        title={streaming ? '停止生成（ESC）' : '发送'}
                        aria-label={streaming ? '停止生成' : '发送'}
                        className={cn(
                          'shrink-0 flex items-center justify-center w-8 h-8 rounded-full transition-colors',
                          streaming || canSend
                            ? 'bg-gray-800 dark:bg-gray-200 text-white dark:text-gray-900 hover:bg-gray-700 dark:hover:bg-gray-300'
                            : 'bg-gray-200 dark:bg-gray-800 text-gray-400 cursor-not-allowed'
                        )}
                      >
                        {streaming ? <Spinner /> : <ArrowUp className="h-4 w-4" />}
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default ChatInput
