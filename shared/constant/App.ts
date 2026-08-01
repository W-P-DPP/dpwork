import type {NAPP} from "~/type/App"
import type { UseAnthropic } from "~/type/useAnthropic";

export const DEFAULT_PERMISSION:NAPP.IPermission[] =[
    {
        name:'default',
        description:`${import.meta.env.VITE_APP_NAME}在每次编辑前都会请求批准。`
    },
    {
        name:'acceptEdits',
        description:`${import.meta.env.VITE_APP_NAME}自动批准文件操作而无需提示。`
    },
    {
        name:'dontAsk',
        description:`${import.meta.env.VITE_APP_NAME}将任何权限提示转换为拒绝。`
    },
    {
        name:'bypassPermissions',
        description:`${import.meta.env.VITE_APP_NAME}自动批准所有工具使用而无需提示。`
    },
    {
        name:'plan',
        description:`${import.meta.env.VITE_APP_NAME}将进行探索并在编辑前提出一个计划。`
    },
    {
        name:'auto',
        description:`${import.meta.env.VITE_APP_NAME}将批准通过安全检查的行动，并暂停任何有风险的操作。`
    },
]

export const DEFAULT_TOOLS: NAPP.ToolOption[] = [
  { value: 'Read', displayName: 'Read', description: '读取文件' },
  { value: 'Write', displayName: 'Write', description: '写入文件' },
  { value: 'Edit', displayName: 'Edit', description: '编辑文件' },
  { value: 'Glob', displayName: 'Glob', description: '文件模式匹配' },
  { value: 'Grep', displayName: 'Grep', description: '内容搜索' },
  { value: 'Bash', displayName: 'Bash', description: '执行命令' },
  { value: 'WebSearch', displayName: 'WebSearch', description: '网络搜索' },
  { value: 'WebFetch', displayName: 'WebFetch', description: '获取网页内容' },
]

export const DEFAULT_CHAT_CONFIG:UseAnthropic.IUseAnthropicConfig ={
    prompt:"",
    options:{
        permissionMode:"default",
        skills:"all",
    }
}