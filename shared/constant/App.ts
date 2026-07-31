import type {NAPP} from "~/type/App"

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
]