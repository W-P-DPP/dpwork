import { create } from 'zustand'
import type { CommandItemData } from '@/components/SlashCommandPalette'
import type { SkillOption, ToolOption } from '@/components/ChatToolbar'
import { BUILTIN_NAMES } from '~/shared/constant'

interface CommandsStore {
  /** 所有指令（内置 + skills） */
  commands: CommandItemData[]
  /** 仅自定义 skills */
  skills: SkillOption[]
  /** 内置工具 */
  tools: ToolOption[]
  /** 是否已加载 */
  loaded: boolean

  /** 初始化：从 SDK 获取指令列表 */
  init: () => Promise<void>
}

export const useCommandsStore = create<CommandsStore>((set) => ({
  commands: [],
  skills: [],
  tools: [],
  loaded: false,

  init: async () => {
    try {
      const cmds = await window.claude.supportedCommands()
      const commands: CommandItemData[] = cmds.map((c) => ({
        name: c.name,
        description: c.description,
        argumentHint: c.argumentHint,
        aliases: c.aliases,
      }))

      set({
        commands,
        skills: commands
          .filter((c) => !BUILTIN_NAMES.has(c.name))
          .map((c) => ({
            value: `/${c.name}`,
            displayName: c.name,
            description: c.description,
          })),
        tools: [
          { value: 'Read', displayName: 'Read', description: '读取文件' },
          { value: 'Write', displayName: 'Write', description: '写入文件' },
          { value: 'Edit', displayName: 'Edit', description: '编辑文件' },
          { value: 'Glob', displayName: 'Glob', description: '文件模式匹配' },
          { value: 'Grep', displayName: 'Grep', description: '内容搜索' },
          { value: 'Bash', displayName: 'Bash', description: '执行命令' },
          { value: 'WebSearch', displayName: 'WebSearch', description: '网络搜索' },
          { value: 'WebFetch', displayName: 'WebFetch', description: '获取网页内容' },
        ],
        loaded: true,
      })
    } catch {
      set({ loaded: true })
    }
  },
}))
