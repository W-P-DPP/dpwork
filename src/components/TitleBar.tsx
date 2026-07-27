import { useEffect, useState, type ReactNode } from 'react'

interface TitleBarProps {
  /** 应用名称，显示在标题栏左侧 */
  appName?: string
  /** 自定义菜单内容，渲染在应用名称旁边 */
  children?: ReactNode
}

/**
 * 自定义 Electron 标题栏组件
 *
 * 支持：
 * - 拖拽移动窗口
 * - 窗口控制按钮（最小化、最大化/还原、关闭）
 * - 自定义菜单区域（通过 children 传入）
 * - 暗色模式适配
 */
function TitleBar({ appName = import.meta.env.VITE_APP_NAME, children }: TitleBarProps) {
  const [isMaximized, setIsMaximized] = useState(false)

  useEffect(() => {
    // 初始化时查询窗口状态
    if (window.windowControls) {
      window.windowControls.isMaximized().then(setIsMaximized)
      // 监听窗口状态变化
      const unsubscribe = window.windowControls.onStateChanged(setIsMaximized)
      return unsubscribe
    }
  }, [])

  const handleMinimize = () => window.windowControls?.minimize()
  const handleToggleMaximize = () => window.windowControls?.toggleMaximize()
  const handleClose = () => window.windowControls?.close()

  return (
    <header
      className="titlebar fixed top-0 left-0 right-0 z-50 flex items-center h-10 select-none"
      style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
    >
      {/* ── 左侧：应用名称 + 自定义菜单 ── */}
      <div
        className="flex items-center gap-1 h-full pl-3"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <span className="text-sm font-semibold text-foreground/80 tracking-tight">
          {appName}
        </span>
      </div>

      {/* ── 中间：自定义菜单区域（可交互） ── */}
      <nav
        className="flex items-center gap-0.5 h-full flex-1 pl-2"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        {children}
      </nav>

      {/* ── 右侧：窗口控制按钮 ── */}
      <div
        className="flex items-center h-full ml-auto"
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        {/* 最小化 */}
        <button
          type="button"
          onClick={handleMinimize}
          className="win-control-btn"
          aria-label="最小化"
          title="最小化"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <rect x="1" y="5.5" width="10" height="1" fill="currentColor" />
          </svg>
        </button>

        {/* 最大化 / 还原 */}
        <button
          type="button"
          onClick={handleToggleMaximize}
          className="win-control-btn"
          aria-label={isMaximized ? '还原' : '最大化'}
          title={isMaximized ? '还原' : '最大化'}
        >
          {isMaximized ? (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <rect x="2.5" y="0.5" width="8" height="8" rx="0.5" stroke="currentColor" />
              <rect x="1" y="3" width="8" height="8" rx="0.5" fill="var(--background)" stroke="currentColor" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
              <rect x="1" y="1" width="10" height="10" rx="1" stroke="currentColor" />
            </svg>
          )}
        </button>

        {/* 关闭 */}
        <button
          type="button"
          onClick={handleClose}
          className="win-control-btn win-control-close"
          aria-label="关闭"
          title="关闭"
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M1 1L11 11M11 1L1 11" stroke="currentColor" strokeWidth="1.2" />
          </svg>
        </button>
      </div>
    </header>
  )
}

export default TitleBar
