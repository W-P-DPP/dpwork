import { Options } from "@anthropic-ai/claude-agent-sdk"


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