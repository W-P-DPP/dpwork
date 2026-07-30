import { cn } from '@/lib/utils'

// ======================== Types ========================

/** 指令数据项（对应 SDK 的 SlashCommand 类型） */
export interface CommandItemData {
  name: string
  description: string
  argumentHint: string
  aliases?: string[]
}

// ======================== Props ========================

interface SlashCommandPaletteProps {
  /** 选中回调（返回 "/name " 格式的指令文本） */
  onSelect: (commandText: string) => void
  /** 已过滤的指令列表 */
  commands: CommandItemData[]
  /** 键盘高亮索引（-1 = 无高亮） */
  selectedIndex: number
}

// ======================== Helpers ========================

/** 模糊匹配：query 中每个字符按顺序在 target 中出现即匹配 */
export function fuzzyMatch(query: string, target: string): boolean {
  if (!query) return true
  let qi = 0
  for (let ti = 0; ti < target.length && qi < query.length; ti++) {
    if (target[ti].toLowerCase() === query[qi].toLowerCase()) {
      qi++
    }
  }
  return qi === query.length
}

/** 按名称区分内置指令与自定义 skills */
function groupCommands(commands: CommandItemData[]) {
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

function SlashCommandPalette({
  onSelect,
  commands,
  selectedIndex,
}: SlashCommandPaletteProps) {
  const { builtins, custom } = groupCommands(commands)
  const isEmpty = builtins.length === 0 && custom.length === 0

  const handleClick = (name: string) => {
    onSelect(`/${name} `)
  }

  return (
    <div className="flex flex-col bg-popover text-popover-foreground">
      {isEmpty ? (
        <div className="py-6 text-center text-sm text-muted-foreground">
          无匹配指令
        </div>
      ) : (
        <div className="overflow-y-auto max-h-72 p-1">
          {builtins.length > 0 && (
            <div>
              <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                内置指令
              </div>
              {builtins.map((cmd, i) => {
                  const tooltip = [
                    `/${cmd.name}`,
                    cmd.description,
                    cmd.argumentHint,
                    cmd.aliases?.length ? `别名: ${cmd.aliases.join(', ')}` : '',
                  ]
                    .filter(Boolean)
                    .join('\n')

                  return (
                <button
                  key={cmd.name}
                  onClick={() => handleClick(cmd.name)}
                  title={tooltip}
                  className={cn(
                    'w-full flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-left cursor-pointer',
                    selectedIndex === i
                      ? 'bg-accent text-accent-foreground'
                      : 'hover:bg-muted'
                  )}
                >
                  <span className="text-sm font-medium truncate shrink-0">
                    /{cmd.name}
                  </span>
                  {cmd.description && (
                    <span className="text-xs text-muted-foreground truncate">
                      {cmd.description}
                    </span>
                  )}
                  {cmd.argumentHint && (
                    <span className="ml-auto text-xs text-muted-foreground shrink-0">
                      {cmd.argumentHint}
                    </span>
                  )}
                </button>
                  )
                })}
            </div>
          )}

          {custom.length > 0 && (
            <div>
              <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                自定义 Skills
              </div>
              {custom.map((cmd, i) => {
                const idx = builtins.length + i
                const tooltip = [
                  `/${cmd.name}`,
                  cmd.description,
                  cmd.argumentHint,
                  cmd.aliases?.length ? `别名: ${cmd.aliases.join(', ')}` : '',
                ]
                  .filter(Boolean)
                  .join('\n')

                return (
                  <button
                    key={cmd.name}
                    onClick={() => handleClick(cmd.name)}
                    title={tooltip}
                    className={cn(
                      'w-full flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-left cursor-pointer',
                      selectedIndex === idx
                        ? 'bg-accent text-accent-foreground'
                        : 'hover:bg-muted'
                    )}
                  >
                    <span className="text-sm font-medium truncate shrink-0">
                      /{cmd.name}
                    </span>
                    {cmd.description && (
                      <span className="text-xs text-muted-foreground truncate">
                        {cmd.description}
                      </span>
                    )}
                    {/* {cmd.argumentHint && (
                      <span className="ml-auto text-xs text-muted-foreground shrink-0">
                        {cmd.argumentHint}
                      </span>
                    )} */}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default SlashCommandPalette
