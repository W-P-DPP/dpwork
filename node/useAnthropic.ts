import { query, listSessions, getSessionMessages, startup, type SDKSessionInfo, type SessionMessage, type SlashCommand } from "@anthropic-ai/claude-agent-sdk";
import type { UseAnthropic } from "../type/useAnthropic";


export async function testSDK(config: UseAnthropic.IUseAnthropicConfig | null = null) {

    const results: string[] = []
    for await (const message of query({
        prompt: "我们刚刚聊了什么",
        options: { allowedTools: ["Read", "Edit", "Bash"],resume:"83fa6f73-34a2-41f1-b451-4193b5dd1ef3" }
    })) {
        if ("result" in message) {
            console.log(message.result)
            results.push(message.result)
        }
    }
    return results
}

// ======================== 流式消息事件类型 ========================

export interface PromptStreamEventTextDelta {
  type: 'text_delta'
  text: string
}

export interface PromptStreamEventToolUse {
  type: 'tool_use'
  name: string
  input?: Record<string, unknown>
}

export interface PromptStreamEventThinking {
  type: 'thinking'
  thinking: string
}

export interface PromptStreamEventResult {
  type: 'result'
  result: string
  sessionId: string
}

export type PromptStreamEvent =
  | PromptStreamEventTextDelta
  | PromptStreamEventToolUse
  | PromptStreamEventThinking
  | PromptStreamEventResult

/**
 * 发送消息并流式返回事件
 * @param options.prompt - 用户输入的消息
 * @param options.sessionId - 已有会话 ID（续写），不传则创建新会话
 * @param options.allowedTools - 允许的工具列表
 */
export async function* sendPrompt(options: {
  prompt: string
  sessionId?: string
  allowedTools?: string[]
}): AsyncGenerator<PromptStreamEvent> {
  let currentSessionId: string | undefined

  for await (const message of query({
    prompt: options.prompt,
    options: {
      allowedTools: options.allowedTools ?? ['Read', 'Write', 'Edit', 'Glob', 'Grep', 'Bash', 'WebSearch', 'WebFetch'],
      resume: options.sessionId,
      includePartialMessages: true,
    },
  })) {
    // 1. 流式增量：partial assistant text（打字机效果）
    if (message.type === 'stream_event') {
      const event = (message as any).event
      if (event?.type === 'content_block_delta') {
        if (event.delta?.type === 'text_delta' && event.delta.text) {
          yield { type: 'text_delta', text: event.delta.text }
        }
      }
    }

    // 2. 完整 assistant 消息（含结构化内容块）
    if (message.type === 'assistant') {
      const msg = message as any
      if (msg.message?.content) {
        for (const block of msg.message.content) {
          if (block.type === 'thinking' && block.thinking) {
            yield { type: 'thinking', thinking: block.thinking }
          }
          if (
            block.type === 'tool_use' ||
            block.type === 'mcp_tool_use' ||
            block.type === 'server_tool_use'
          ) {
            yield { type: 'tool_use', name: block.name, input: block.input }
          }
        }
      }
    }

    // 3. 最终结果：捕获 sessionId
    if (message.type === 'result') {
      currentSessionId = (message as any).session_id
      yield {
        type: 'result',
        result: (message as any).result ?? '',
        sessionId: currentSessionId ?? options.sessionId ?? '',
      }
    }
  }
}

/** 流式版本：返回 AsyncGenerator，逐条 yield 文本 chunk（打字机效果） */
export async function* testSDKStream(config: UseAnthropic.IUseAnthropicConfig | null = null) {
    for await (const message of query({
        prompt: "What files are in this directory?",
        options: {
            includePartialMessages: true,
            allowedTools: ["Read", "Edit", "Bash"]
        }
    })) {
        // 1. 真正的流式增量：SDKPartialAssistantMessage（type: 'stream_event'）
        if (message.type === 'stream_event') {
            const event = (message as any).event
            // content_block_delta 包含逐字的文本增量
            if (event?.type === 'content_block_delta' && event?.delta?.type === 'text_delta') {
                yield event.delta.text
            }
        }

        // 2. 完整的 assistant 消息（工具调用、思考块等）
        if (message.type === 'assistant') {
            const msg = message as any
            // 有文本内容时 yield
            if (msg.message?.content) {
                for (const block of msg.message.content) {
                    if (block.type === 'text' && block.text) {
                        yield block.text + '\n'
                    }
                    if (block.type === 'tool_use') {
                        yield `🔧 工具调用: ${block.name}\n`
                    }
                }
            }
        }

        // 3. 最终结果
        if (message.type === 'result') {
            const msg = message as any
            if (msg.result) {
                yield `\n✅ 完成: ${msg.result}\n`
            }
        }
    }
}

// 获取会话历史
export async function listSession(): Promise<SDKSessionInfo[]> {
    const sessions = await listSessions();
    return sessions
}

// 根据会话ID获取某段会话
export async function getSessionMessage(session:SDKSessionInfo|null =null):Promise<SessionMessage[] | null> {
    if (session) {
        const messages = await getSessionMessages(session.sessionId);
       return messages
    }
    return null
}

/**
 * 获取当前可用的所有 slash 指令列表（包括 Claude Code 内置指令和用户安装的 skills）
 * 使用 startup() 预热子进程后立即获取指令，不发送实际 prompt
 */
export async function getSupportedCommands(): Promise<SlashCommand[]> {
    const warm = await startup()
    try {
        const q = warm.query(' ')
        return await q.supportedCommands()
    } finally {
        warm.close()
    }
}