/// <reference types="vite/client" />
import { type SDKSessionInfo, type SessionMessage, type SlashCommand } from "@anthropic-ai/claude-agent-sdk";
import { UseAnthropic } from "~/type/useAnthropic";

interface ImportMetaEnv {
  readonly VITE_APP_NAME: string
  readonly VITE_APP_ID: string
  readonly VITE_DEFAULT_WORKSPACE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare module '*.css' {
  const content: Record<string, string>
  export default content
}

declare global {
  interface Window {
    sys:{
      notify:(title: string, body: string)=>void
    },
    claude: {
      testSDK: () => Promise<string[]>
      testSDKStream: (onChunk: (chunk: string) => void, onDone: () => void, onError?: (err: string) => void) => void
      listSession: () => Promise<SDKSessionInfo[]>
      getSessionMessage: (session:SDKSessionInfo|null) => Promise<SessionMessage[]>
      supportedCommands: () => Promise<SlashCommand[]>
      sendPrompt: (config: UseAnthropic.IUseAnthropicConfig & {
        onChunk: (chunk: {
          type: 'text_delta' | 'tool_use' | 'thinking' | 'result' | 'permission_denied'
          text?: string
          thinking?: string
          name?: string
          input?: Record<string, unknown>
          result?: string
          sessionId?: string
          toolName?: string
          toolUseId?: string
          agentId?: string
          decisionReasonType?: string
          decisionReason?: string
          message?: string
        }) => void
        onDone: (result: { sessionId?: string; aborted?: boolean }) => void
        onError: (err: string) => void
      }) => string
      /** 中断指定流式请求 */
      abortPrompt: (requestId: string) => void
      /** 订阅 SDK 编辑批准请求（default 模式）；返回取消订阅函数 */
      onPermissionRequest: (cb: (payload: UseAnthropic.PermissionRequestInfo) => void) => () => void
      /** 回应用户对编辑的批准/拒绝（allow | deny） */
      respondPermission: (payload: {
        requestId: string
        toolUseID: string
        behavior: 'allow' | 'deny'
        message?: string
      }) => void
    }
    env: {
      NODE_ENV: string
      APP_VERSION: string
      CUSTOM_VAR: string
      ANTHROPIC_API_KEY: string
    }
    ipcRenderer: {
      on: (channel: string, listener: (...args: any[]) => void) => void
      off: (channel: string, listener: (...args: any[]) => void) => void
      send: (channel: string, ...args: any[]) => void
      invoke: (channel: string, ...args: any[]) => Promise<any>
    }
    windowControls: {
      minimize: () => void
      toggleMaximize: () => void
      isMaximized: () => Promise<boolean>
      close: () => void
      onStateChanged: (callback: (isMaximized: boolean) => void) => () => void
    }
    skills: {
      download: (filePath: string, skillKey: string) => Promise<{ success: boolean }>
      delete: (folders: string[]) => Promise<{ success: boolean }>
    }
    dialog: {
      /** 打开系统目录选择器，仅允许选择文件夹；用户取消时返回 null */
      selectDirectory: () => Promise<string | null>
    }
  }
}

export {}
