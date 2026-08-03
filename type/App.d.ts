
export namespace NAPP{

     interface ToolOption {
  value: string
  displayName: string
  description?: string
}
    enum EChatStatus {
        
    }
    enum EPermission{
        default="default",
        acceptEdits="acceptEdits",
        dontAsk="dontAsk",
        bypassPermissions="bypassPermissions",
        plan="plan",
        auto="auto",
    }
    type TPermissionModels = 'default'|"dontAsk"|"acceptEdits"|"bypassPermissions"|"plan"|"auto"

    interface IPermission {
        name:TPermissionModels,
        description:string
    }

    interface ChatInputProps {
      rows?: number
      value: string
      onChange: (value: string) => void
      /** 发送消息回调，传入完整消息文本 */
      onSend?: (message: string) => void
      placeholder?: string
      disabled?: boolean
      /** 是否正在流式生成中（发送按钮显示 Spinner 并可点击中断） */
      streaming?: boolean
      /** 点击中断按钮回调（流式中发送按钮变为停止按钮） */
      onStop?: () => void
      className?: string
      /** 总开关：控制整个底部块（工具栏 + 优化/发送按钮）。false 时该区域完全不渲染，Enter 插入换行 */
      showToolbar?: boolean
      /** 显示发送按钮（流式中为停止按钮）。false 时 Enter 插入换行而不发送 */
      showSend?: boolean
      /** 显示优化按钮（Sparkles） */
      showOptimize?: boolean
      /** 扩展按钮内“上传文件” */
      showUpload?: boolean
      /** 扩展按钮内“技能”选择器 */
      showSkill?: boolean
      /** 扩展按钮内“工具”选择器 */
      showTool?: boolean
      /** 权限模式按钮（Zap） */
      showPermission?: boolean
      /** 模型切换按钮（Bot） */
      showModel?: boolean
      /** 铺满宽度（默认 70% 居中，聊天页样式；表单中传 true 铺满） */
      fluid?: boolean

      selectedModel?: string
      selectedPermission?: string
      models?: ModelOption[]
      modes?: ModeOption[]
      onModelChange?: (model: string) => void
      onPermissionChange?: (mode: string) => void
      onFileSelect?: (files: FileList) => void
      onOptimize?: () => void
    }
    interface ChatToolbarProps {
      /** 当前选中的模型 */
      selectedModel?: string
      /** 当前选中的权限 */
      selectedPermission?: string
      /** 可用模型列表 */
      models?: ModelOption[]
      /** 可用模式列表 */
      modes?: ModeOption[]
      /** 权限列表 */
      permission?: NAPP.IPermission[]
      /** 可用技能列表 */
      skills?: SkillOption[]
      /** 可用工具列表 */
      tools?: ToolOption[]
      /** 模型切换回调 */
      onModelChange?: (model: string) => void
      /** 权限切换回调 */
      onPermissionChange?: (permission: string) => void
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
      /** 扩展按钮内“上传文件” */
      showUpload?: boolean
      /** 扩展按钮内“技能”选择器 */
      showSkill?: boolean
      /** 扩展按钮内“工具”选择器 */
      showTool?: boolean
      /** 权限模式按钮 */
      showPermission?: boolean
      /** 模型切换按钮 */
      showModel?: boolean
    }
}