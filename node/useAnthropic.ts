import { query, listSessions, getSessionMessages, startup, type SDKSessionInfo, type SessionMessage, type SlashCommand } from "@anthropic-ai/claude-agent-sdk";
import type { UseAnthropic } from "../type/useAnthropic";


export async function testSDK(_config: UseAnthropic.IUseAnthropicConfig | null = null) {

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



/**
 * 发送消息并流式返回事件
 * @param options.prompt - 用户输入的消息
 * @param options.sessionId - 已有会话 ID（续写），不传则创建新会话
 * @param options.allowedTools - 允许的工具列表
 */
export async function* sendPrompt(config: UseAnthropic.IUseAnthropicConfig & {
  /** default 模式的权限请求处理器：由主进程注入，把 canUseTool 转发到渲染进程批准 UI */
  onPermissionRequest?: UseAnthropic.PermissionHandler
}): AsyncGenerator<UseAnthropic.PromptStreamEvent> {
  if (!config?.options) return
  let currentSessionId: string | undefined
  // 拆出 sessionId 单独处理：SDK 中 sessionId 与 resume 互斥，不能同时出现在 options 里
  const { sessionId, ...restOptions } = config.options
  // 未选择任何技能时（skills 为空数组或未定义），统一传 "all"，避免 SDK 因空数组禁用全部技能
  const skills: string[] | 'all' =
    Array.isArray(restOptions.skills) && restOptions.skills.length > 0
      ? restOptions.skills
      : 'all'
  // 仅在 default 模式且主进程提供了批准处理器时接通 canUseTool（其他模式维持原状）
  const withApproval = restOptions.permissionMode === 'default' && !!config.onPermissionRequest
  console.log(config)
  for await (const message of query({
    prompt: config.prompt, // chatConfig.prompt → query.prompt（类型一致，无需 as string）
    options: {
      ...restOptions, // chatConfig.options 全量展开 → query.options
      skills, // 覆盖 restOptions.skills：空数组 → "all"
      includePartialMessages: true, // 必须有，否则拿不到 stream_event 打字机增量
      ...(sessionId ? { resume: sessionId } : {}), // chatConfig.options.sessionId → query.options.resume
      // bypassPermissions 模式需显式跳过权限确认，否则 SDK 报错
      ...(restOptions.permissionMode === 'bypassPermissions' ? { allowDangerouslySkipPermissions: true } : {}),
      // default 模式：把 SDK 的 can_use_tool 控制请求接到主进程 → 渲染进程批准 UI
      ...(withApproval
        ? {
            canUseTool: async (
              toolName: string,
              input: Record<string, unknown>,
              opts: {
                signal: AbortSignal
                title?: string
                displayName?: string
                description?: string
                blockedPath?: string
                toolUseID: string
                requestId: string
              },
            ): Promise<import('@anthropic-ai/claude-agent-sdk').PermissionResult> => {
              return config.onPermissionRequest!({
                requestId: opts.requestId,
                toolUseID: opts.toolUseID,
                toolName,
                input,
                title: opts.title,
                displayName: opts.displayName,
                description: opts.description,
                blockedPath: opts.blockedPath,
              })
            },
            // 强制每次编辑都走权限请求：规则引擎可能自动批准部分编辑，用 PreToolUse hook 兜底
            // 输出形状遵循 SyncHookJSONOutput.hookSpecificOutput（SDK 类型即以此转发给 CLI）
            hooks: {
              PreToolUse: [
                {
                  matcher: 'Edit|Write|MultiEdit',
                  hooks: [
                    async () => ({
                      hookSpecificOutput: {
                        hookEventName: 'PreToolUse',
                        permissionDecision: 'ask',
                      } as const,
                    }),
                  ],
                },
              ],
            },
          }
        : {}),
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
        sessionId: currentSessionId ?? sessionId ?? '',
      }
    }
  }
}

/** 流式版本：返回 AsyncGenerator，逐条 yield 文本 chunk（打字机效果） */
export async function* testSDKStream(_config: UseAnthropic.IUseAnthropicConfig | null = null) {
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