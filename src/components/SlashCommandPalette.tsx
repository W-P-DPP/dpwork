import { Slash } from 'lucide-react'
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
  CommandShortcut,
} from '@/components/ui/command'

// ======================== Types ========================

/** 指令数据项（对应 SDK 的 SlashCommand 类型） */
export interface CommandItemData {
  /** 指令名（不含 "/"） */
  name: string
  /** 功能描述 */
  description: string
  /** 参数提示 */
  argumentHint: string
  /** 别名列表 */
  aliases?: string[]
}

// ======================== Props ========================

interface SlashCommandPaletteProps {
  /** 选中指令回调，返回完整指令文本（含 "/"） */
  onSelect: (commandText: string) => void
  /** 可用指令列表 */
  commands: CommandItemData[]
  /** 初始搜索关键词（用户已输入在 / 之后的文本） */
  initialQuery?: string
}

// ======================== Helpers ========================

/** 将指令按来源分组（内置指令 vs 自定义 skills） */
function groupCommands(commands: CommandItemData[]) {
  // 常见的 Claude Code 内置指令名
  const builtinNames = new Set([
    'help', 'clear', 'compact', 'fast', 'config', 'cost',
    'context', 'init', 'doctor', 'memory', 'permissions',
    'status', 'review', 'security-review', 'simplify',
    'agents', 'workflows', 'tasks', 'mcp', 'ide',
    'export', 'resume', 'login', 'logout', 'upgrade',
    'release-notes', 'loop', 'output-style', 'model',
    'add-dir', 'usage',
  ])

  const builtins: CommandItemData[] = []
  const custom: CommandItemData[] = []

  for (const cmd of commands) {
    if (builtinNames.has(cmd.name)) {
      builtins.push(cmd)
    } else {
      custom.push(cmd)
    }
  }

  return { builtins, custom }
}

// ======================== Component ========================

/**
 * 斜杠指令面板
 *
 * 基于 cmdk Command，展示可用的 Claude 指令列表，
 * 支持搜索过滤、键盘导航和点击选择。
 * 由父组件（ChatInput）控制显示/隐藏和定位。
 */
function SlashCommandPalette({
  onSelect,
  commands,
  initialQuery = '',
}: SlashCommandPaletteProps) {
  const { builtins, custom } = groupCommands(commands)

  const handleSelect = (name: string) => {
    onSelect(`/${name} `)
  }

  return (
    <Command className="border border-gray-200 dark:border-gray-700 shadow-lg rounded-xl">
      <CommandInput
        defaultValue={initialQuery}
        placeholder="搜索指令..."
        className="h-9"
        autoFocus
      />
      <CommandList>
        <CommandEmpty>无匹配指令</CommandEmpty>

        {builtins.length > 0 && (
          <CommandGroup heading="内置指令">
            {builtins.map((cmd) => (
              <CommandItem
                key={cmd.name}
                value={cmd.name}
                keywords={[cmd.name, ...(cmd.aliases ?? [])]}
                onSelect={() => handleSelect(cmd.name)}
                className="cursor-pointer"
              >
                <Slash className="size-3.5 shrink-0 text-muted-foreground" />
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-medium truncate">
                    /{cmd.name}
                  </span>
                  {cmd.description && (
                    <span className="text-[11px] text-muted-foreground truncate">
                      {cmd.description}
                    </span>
                  )}
                </div>
                {cmd.argumentHint && (
                  <CommandShortcut>{cmd.argumentHint}</CommandShortcut>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {custom.length > 0 && (
          <CommandGroup heading="自定义 Skills">
            {custom.map((cmd) => (
              <CommandItem
                key={cmd.name}
                value={cmd.name}
                keywords={[cmd.name, ...(cmd.aliases ?? [])]}
                onSelect={() => handleSelect(cmd.name)}
                className="cursor-pointer"
              >
                <Slash className="size-3.5 shrink-0 text-muted-foreground" />
                <div className="flex flex-col min-w-0">
                  <span className="text-sm font-medium truncate">
                    /{cmd.name}
                  </span>
                  {cmd.description && (
                    <span className="text-[11px] text-muted-foreground truncate">
                      {cmd.description}
                    </span>
                  )}
                </div>
                {cmd.argumentHint && (
                  <CommandShortcut>{cmd.argumentHint}</CommandShortcut>
                )}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  )
}

export default SlashCommandPalette
