import { Options, type PermissionResult } from "@anthropic-ai/claude-agent-sdk"


export namespace UseAnthropic {
    interface PromptStreamEventTextDelta {
        type: 'text_delta'
        text: string
    }

    interface PromptStreamEventToolUse {
        type: 'tool_use'
        name: string
        input?: Record<string, unknown>
    }

    interface PromptStreamEventThinking {
        type: 'thinking'
        thinking: string
    }

    interface PromptStreamEventResult {
        type: 'result'
        result: string
        sessionId: string
    }

    /**
     * 权限被自动拒绝的事件（dontAsk / auto 等模式下 SDK 不弹窗直接拒绝时产生）。
     * 对应 SDK 的 SDKPermissionDeniedMessage（type:'system' / subtype:'permission_denied'）。
     */
    interface PromptStreamEventPermissionDenied {
        type: 'permission_denied'
        /** 被拒绝的工具名（如 Edit / Bash） */
        toolName: string
        /** 该次工具调用的唯一 ID（去重 / 逐条关闭用） */
        toolUseId: string
        /** 子代理发起时携带的子代理 ID */
        agentId?: string
        /** 拒绝原因判别符（dontAsk 下为 'mode'） */
        decisionReasonType?: string
        /** 人类可读的拒绝原因 */
        decisionReason?: string
        /** SDK 返回给模型的拒绝文案 */
        message: string
    }

    type PromptStreamEvent =
        | PromptStreamEventTextDelta
        | PromptStreamEventToolUse
        | PromptStreamEventThinking
        | PromptStreamEventResult
        | PromptStreamEventPermissionDenied

    /**
     * 一条"操作被拒绝"记录（dontAsk 等模式下 SDK 自动拒绝时产生，用于 UI 横幅展示）。
     * 与 PermissionRequestInfo 不同：后者是等待用户裁决的请求，这里是已被策略拒绝的结果。
     */
    interface DeniedItem {
        /** 去重 / 逐条关闭的键（沿用 toolUseId） */
        id: string
        toolName: string
        /** SDK 返回给模型的拒绝文案 */
        message: string
        decisionReasonType?: string
        decisionReason?: string
        agentId?: string
        /** 记录时间戳（排序 / 展示） */
        timestamp: number
    }

    /**
     * SDK canUseTool 权限请求的透传载荷（主进程 → 渲染进程）。
     * requestId 用于关联当前流式请求；toolUseID 是单次工具调用的唯一键，批准响应据此回执。
     */
    interface PermissionRequestInfo {
        requestId: string
        toolUseID: string
        toolName: string
        input: Record<string, unknown>
        /** SDK 渲染好的提示句（如 "Claude wants to edit foo.ts"），优先展示 */
        title?: string
        /** 工具动作短名词（如 "Edit file"），适合按钮/紧凑 UI */
        displayName?: string
        /** 人类可读的副标题 */
        description?: string
        /** 触发权限请求的文件路径（如 Bash 访问目录外路径） */
        blockedPath?: string
    }

    /** 权限请求处理器：返回 SDK 的 PermissionResult 决定放行/拒绝 */
    type PermissionHandler = (req: PermissionRequestInfo) => Promise<PermissionResult>
    enum EPermissionMode {
        acceptEdits = "acceptEdits",
        default = "default",
        bypassPermissions = "bypassPermissions",
        dontAsk = "dontAsk",
        plan = "plan",
        auto = "auto"
    }
    type TPermissionModels = 'default' | "dontAsk" | "acceptEdits" | "bypassPermissions" | "plan" | "auto"

    enum ETools {
        Read = "Read",
        Edit = "Edit",
        Write = "Write",
        Glob = "Glob",
        Grep = "Grep",
        Bash = "Bash",
        WebSearch = "WebSearch",
        WebFetch = "WebFetch",
        ToolSearch = "ToolSearch",
        Agent = "Agent",
        Skill = "Skill",
        AskUserQuestion = "AskUserQuestion",
        TaskCreate = "TaskCreate",
        TaskUpdate = "TaskUpdate"
    }
    interface IUseAnthropicConfig {
        prompt: string | AsyncIterable<SDKUserMessage>,
        options:Options
    }
}