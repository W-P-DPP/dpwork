import { ipcRenderer, contextBridge } from 'electron'
import type { UseAnthropic } from "../type/useAnthropic";

// --------- Expose some API to the Renderer process ---------
contextBridge.exposeInMainWorld('ipcRenderer', {
  on(...args: Parameters<typeof ipcRenderer.on>) {
    const [channel, listener] = args
    return ipcRenderer.on(channel, (event, ...args) => listener(event, ...args))
  },
  off(...args: Parameters<typeof ipcRenderer.off>) {
    const [channel, ...omit] = args
    return ipcRenderer.off(channel, ...omit)
  },
  send(...args: Parameters<typeof ipcRenderer.send>) {
    const [channel, ...omit] = args
    return ipcRenderer.send(channel, ...omit)
  },
  invoke(...args: Parameters<typeof ipcRenderer.invoke>) {
    const [channel, ...omit] = args
    return ipcRenderer.invoke(channel, ...omit)
  },

  // You can expose other APTs you need here.
  // ...
})

// 窗口控制 API
contextBridge.exposeInMainWorld('windowControls', {
  minimize: () => ipcRenderer.invoke('window-minimize'),
  toggleMaximize: () => ipcRenderer.invoke('window-toggle-maximize'),
  isMaximized: () => ipcRenderer.invoke('window-is-maximized'),
  close: () => ipcRenderer.invoke('window-close'),
  onStateChanged: (callback: (isMaximized: boolean) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, isMaximized: boolean) => {
      callback(isMaximized)
    }
    ipcRenderer.on('window-state-changed', handler)
    // 返回取消监听的函数
    return () => {
      ipcRenderer.off('window-state-changed', handler)
    }
  },
})

contextBridge.exposeInMainWorld('env', {
  NODE_ENV: process.env.NODE_ENV || 'development',
  APP_VERSION: process.env.npm_package_version || '1.0.0',
  // 暴露自定义变量
  CUSTOM_VAR: process.env.CUSTOM_VAR || '默认值',
  ANTHROPIC_API_KEY:process.env["ANTHROPIC_API_KEY"]
})

// 通过 IPC 调用 main process，避免 preload 直接依赖 claude-agent-sdk
// 技能下载 API
contextBridge.exposeInMainWorld('skills', {
  download: (filePath: string, skillKey: string) =>
    ipcRenderer.invoke('skill-download', filePath, skillKey),
  delete: (folders: string[]) =>
    ipcRenderer.invoke('skill-delete', folders),
})

contextBridge.exposeInMainWorld('claude', {
  testSDK: () => ipcRenderer.invoke('test-sdk'),

  /** 获取可用的 slash 指令列表 */
  supportedCommands: () => ipcRenderer.invoke('supportedCommands'),

  /** 流式调用：每收到一个 chunk 就回调 onChunk，出错回调 onError，完成后回调 onDone */
  testSDKStream: (
    onChunk: (chunk: string) => void,
    onDone: () => void,
    onError?: (err: string) => void
  ) => {
    const chunkHandler = (_event: Electron.IpcRendererEvent, chunk: string) => {
      onChunk(chunk)
    }
    const doneHandler = () => {
      cleanup()
      onDone()
    }
    const errorHandler = (_event: Electron.IpcRendererEvent, errMsg: string) => {
      cleanup()
      onError?.(errMsg)
    }
    const cleanup = () => {
      ipcRenderer.off('test-sdk-chunk', chunkHandler)
      ipcRenderer.off('test-sdk-done', doneHandler)
      ipcRenderer.off('test-sdk-error', errorHandler)
    }
    ipcRenderer.on('test-sdk-chunk', chunkHandler)
    ipcRenderer.on('test-sdk-done', doneHandler)
    ipcRenderer.on('test-sdk-error', errorHandler)
    ipcRenderer.send('test-sdk-stream')
  },

  listSession:()=>ipcRenderer.invoke('listSession'),
  getSessionMessage:(session: any)=>ipcRenderer.invoke('getSessionMessage', session),

  /** 发送消息（新建或续写会话），流式回调 */
  sendPrompt: (config: UseAnthropic.IUseAnthropicConfig&{
    onChunk: (chunk: any) => void
    onDone: (result: { sessionId?: string }) => void
    onError: (err: string) => void
  }) => {
    const chunkHandler = (_event: Electron.IpcRendererEvent, chunk: any) => {
      config.onChunk(chunk)
    }
    const doneHandler = (_event: Electron.IpcRendererEvent, result: { sessionId?: string }) => {
      cleanup()
      config.onDone(result)
    }
    const errorHandler = (_event: Electron.IpcRendererEvent, errMsg: string) => {
      cleanup()
      config.onError(errMsg)
    }
    const cleanup = () => {
      ipcRenderer.off('send-prompt-chunk', chunkHandler)
      ipcRenderer.off('send-prompt-done', doneHandler)
      ipcRenderer.off('send-prompt-error', errorHandler)
    }
    ipcRenderer.on('send-prompt-chunk', chunkHandler)
    ipcRenderer.on('send-prompt-done', doneHandler)
    ipcRenderer.on('send-prompt-error', errorHandler)
    ipcRenderer.send('send-prompt', {
      prompt: config.prompt,
      options: config.options,
    })
  },


})
