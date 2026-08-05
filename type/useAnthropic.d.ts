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

    type PromptStreamEvent =
        | PromptStreamEventTextDelta
        | PromptStreamEventToolUse
        | PromptStreamEventThinking
        | PromptStreamEventResult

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