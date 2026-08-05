import { app, BrowserWindow, dialog, ipcMain } from 'electron'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import os from 'node:os'
import { UseAnthropic } from '~/type/useAnthropic'
import { showNotification } from '../node/SYSNotification'

const require = createRequire(import.meta.url)
const __dirname = path.dirname(fileURLToPath(import.meta.url))

require('dotenv').config({ path: path.join(__dirname, '..', '.env') })

// The built directory structure
//
// ├─┬─┬ dist
// │ │ └── index.html
// │ │
// │ ├─┬ dist-electron
// │ │ ├── main.js
// │ │ └── preload.mjs
// │
process.env.APP_ROOT = path.join(__dirname, '..')

export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST

// Windows 上系统通知（Toast）要求设置 AppUserModelID，否则通知不会显示
if (process.platform === 'win32') {
  app.setAppUserModelId(process.env.VITE_APP_NAME as string)
}

let win: BrowserWindow | null

function createWindow() {
  win = new BrowserWindow({
    icon: path.join(process.env.VITE_PUBLIC, 'electron-vite.svg'),
    frame: false,
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
    },
  })

  // Test active push message to Renderer-process.
  win.webContents.on('did-finish-load', () => {
    win?.webContents.send('main-process-message', (new Date).toLocaleString())
  })

  // 监听窗口最大化/还原状态变化，通知渲染进程
  win.on('maximize', () => win?.webContents.send('window-state-changed', true))
  win.on('unmaximize', () => win?.webContents.send('window-state-changed', false))

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(VITE_DEV_SERVER_URL)
  } else {
    // win.loadFile('dist/index.html')
    win.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

// ── 窗口控制 IPC ──
ipcMain.handle('window-minimize', () => {
  win?.minimize()
})

ipcMain.handle('window-toggle-maximize', () => {
  if (win?.isMaximized()) {
    win.unmaximize()
  } else {
    win?.maximize()
  }
})

ipcMain.handle('window-is-maximized', () => {
  return win?.isMaximized() ?? false
})

ipcMain.handle('window-close', () => {
  win?.close()
})

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    win = null
  }
})

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

// 通过 IPC 将 SDK 调用桥接到 main process，避免 preload 直接依赖 claude-agent-sdk
ipcMain.handle('test-sdk', async () => {
  const { testSDK } = await import('../node/useAnthropic')
  return testSDK()
})

// 流式版本：逐条推送消息到渲染进程
ipcMain.on('test-sdk-stream', async (event) => {
  const { testSDKStream } = await import('../node/useAnthropic')
  const sender = event.sender
  try {
    for await (const chunk of testSDKStream()) {
      sender.send('test-sdk-chunk', chunk)
    }
    sender.send('test-sdk-done')
  } catch (err: any) {
    sender.send('test-sdk-error', err?.message ?? String(err))
  }
})

// 获取支持的指令列表
ipcMain.handle('supportedCommands', async () => {
  const { getSupportedCommands } = await import('../node/useAnthropic')
  return getSupportedCommands()
})

// 获取会话历史
ipcMain.handle('listSession',async ()=>{
    const { listSession } = await import('../node/useAnthropic')
    return listSession()

})
// 根据会话ID获取某段会话
ipcMain.handle('getSessionMessage',async (_event, session)=>{
    const { getSessionMessage } = await import('../node/useAnthropic')
    return getSessionMessage(session)

})

// 正在进行的流式请求注册表：requestId -> AbortController
// 渲染进程发起流式后拿到 requestId，中断时用它精确取消对应的 SDK 查询
const activePrompts = new Map<string, AbortController>()

// 挂起的编辑批准请求：toolUseID -> resolve
// canUseTool 回调被调用时把 resolver 挂在这里，等渲染进程回执 permission-response 后再 resolve
const pendingPermissions = new Map<string, (r: import('@anthropic-ai/claude-agent-sdk').PermissionResult) => void>()

// 发送消息（新建或续写会话）
ipcMain.on('send-prompt', async (event, payload: {
  requestId: string
  prompt: string
  options: UseAnthropic.IUseAnthropicConfig['options']
}) => {
  const { sendPrompt } = await import('../node/useAnthropic')
  const sender = event.sender
  const { requestId, prompt, options } = payload

  // AbortController 是 class，无法跨 IPC 序列化，必须由主进程创建并注入 options
  const controller = new AbortController()
  activePrompts.set(requestId, controller)

  let sessionId: string | undefined
  let aborted = false
  let completed = false
  // default 模式的权限请求处理器：转发给渲染进程展示批准 UI，挂起 Promise 等回执
  const onPermissionRequest: UseAnthropic.PermissionHandler = async (req) => {
    // req.requestId 是 SDK 的 control_request request_id（非渲染侧流式 id），
    // 渲染进程仅用 toolUseID 关联/回执，故直接转发 req 即可
    sender.send('send-prompt-permission-request', req)
    return new Promise<import('@anthropic-ai/claude-agent-sdk').PermissionResult>((resolve) => {
      // 中断时立即结算为拒绝：权限提示无 park deadline，不处理会导致 SDK 永久挂起
      const abortHandler = () => {
        pendingPermissions.delete(req.toolUseID)
        resolve({ behavior: 'deny', message: '会话已中断' })
      }
      // 存储的 resolver 统一走包装：无论 permission-response 还是 finally 结算，都清理 abort 监听
      pendingPermissions.set(req.toolUseID, (r) => {
        controller.signal.removeEventListener('abort', abortHandler)
        // CLI 的 allow 分支校验强制要求 updatedInput，缺了会报
        // "Tool permission request failed: ZodError"；渲染进程回执 allow 时补上原请求 input
        resolve(
          r.behavior === 'allow'
            ? { behavior: 'allow', updatedInput: r.updatedInput ?? req.input }
            : r,
        )
      })
      if (controller.signal.aborted) {
        abortHandler()
      } else {
        controller.signal.addEventListener('abort', abortHandler, { once: true })
      }
    })
  }
  try {
    for await (const chunk of sendPrompt({
      prompt,
      options: { ...options, abortController: controller },
      onPermissionRequest,
    })) {
      if (chunk.type === 'result') {
        sessionId = chunk.sessionId
      }
      sender.send('send-prompt-chunk', chunk)
    }
    // 正常跑完，但可能恰好发生在 abort 信号之后
    aborted = controller.signal.aborted
    completed = true
  } catch (err: any) {
    if (controller.signal.aborted) {
      // 主动中断：SDK 会抛 AbortError，属正常收尾而非错误
      aborted = true
      completed = true
    } else {
      sender.send('send-prompt-error', err?.message ?? String(err))
    }
  } finally {
    activePrompts.delete(requestId)
    // 流结束/中断时结算所有悬挂的批准请求为拒绝，避免 SDK 永久阻塞
    for (const resolve of pendingPermissions.values()) {
      resolve({ behavior: 'deny', message: '会话已结束或已中断' })
    }
    pendingPermissions.clear()
    if (completed) {
      // 中断时带 aborted 标记，渲染进程据此保留已生成的部分文本
      sender.send('send-prompt-done', { sessionId, ...(aborted ? { aborted: true } : {}) })
    }
  }
})

// 渲染进程回执编辑批准/拒绝：按 toolUseID 找到挂起的 resolver 并结算
ipcMain.on('permission-response', (_event, payload: {
  requestId: string
  toolUseID: string
  behavior: 'allow' | 'deny'
  message?: string
}) => {
  const resolve = pendingPermissions.get(payload.toolUseID)
  if (resolve) {
    pendingPermissions.delete(payload.toolUseID)
    resolve(
      payload.behavior === 'allow'
        ? { behavior: 'allow' }
        : { behavior: 'deny', message: payload.message ?? '用户拒绝了该操作' },
    )
  }
})

// 中断流式请求；无活动流时是 no-op（Map 中查无此 requestId）
ipcMain.on('abort-prompt', (_event, requestId: string) => {
  activePrompts.get(requestId)?.abort()
})

// ── 技能下载 IPC ──
ipcMain.handle('skill-download', async (_event, filePath: string, skillKey: string) => {
  const { downloadFile } = await import('../utils/node/download')
  const { extractZip } = await import('../utils/node/extract')

  const baseUrl = process.env.VITE_FILE_STATIC_PREFIX ?? ''
  const url = `${baseUrl}/${filePath}`
  const tmpFile = path.join(os.tmpdir(), `skill-${Date.now()}.zip`)
  const skillsDir = path.join(os.homedir(), '.claude', 'skills')
  const skillDir = path.join(skillsDir, skillKey)

  // 重复安装时先清理旧目录
  if (fs.existsSync(skillDir)) {
    fs.rmSync(skillDir, { recursive: true, force: true })
  }

  await downloadFile(url, tmpFile)
  await extractZip(tmpFile, skillsDir)
  fs.unlinkSync(tmpFile)

  return { success: true }
})

// ── 技能删除 IPC ──
ipcMain.handle('skill-delete', async (_event,  folders: string[]) => {
  const skillsDir = path.join(os.homedir(), '.claude', 'skills')
  // const skillDir = path.join(skillsDir, skillKey)


  // if (!fs.existsSync(skillDir)) {
  //   return { success: true }
  // }

  // 删除 folders 中指定的子目录
  if (folders && folders.length > 0) {
    for (const folder of folders) {
      const folderPath = path.join(skillsDir, folder)
      if (fs.existsSync(folderPath)) {
        fs.rmSync(folderPath, { recursive: true, force: true })
      }
    }
  }

  // 删除 skill 目录本身（清理剩余文件）
  // fs.rmSync(skillDir, { recursive: true, force: true })

  return { success: true }
})

// 消息通知
ipcMain.on("show-notification",(_event,title:string,body:string)=>showNotification(title,body))

// ── 工作空间目录选择 IPC ──
// 打开系统目录选择器，仅允许选择文件夹；取消时返回 null
ipcMain.handle('dialog-select-directory', async (event) => {
  const parent = BrowserWindow.fromWebContents(event.sender) ?? win
  const options: Electron.OpenDialogOptions = {
    title: '选择工作空间目录',
    properties: ['openDirectory', 'createDirectory'],
  }
  const result = parent
    ? await dialog.showOpenDialog(parent, options)
    : await dialog.showOpenDialog(options)
  if (result.canceled || result.filePaths.length === 0) return null
  return result.filePaths[0]
})

app.whenReady().then(createWindow)
