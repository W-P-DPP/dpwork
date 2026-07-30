import { useState, Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { PanelLeftOpen } from 'lucide-react'
import TitleBar from '@/components/TitleBar'
import Sidebar from '@/components/Sidebar'
import { Button } from '@/components/ui/button'
import { Toaster, toast } from '@/components/ui/toast'

function MainLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  return (
    <Toaster toastManager={toast}>
    <div className="min-h-screen pt-10">
      <TitleBar appName={import.meta.env.VITE_APP_NAME}>
        {/* 👇 在这里添加自定义菜单项，它们会显示在应用名称旁边 */}
        {/* <button className="titlebar-menu-item">文件</button>
        <button className="titlebar-menu-item">编辑</button>
        <button className="titlebar-menu-item">帮助</button> */}
      </TitleBar>

      {/* 左2右8 左右布局 */}
      <div className="flex h-[calc(100vh-2.5rem)]">
        {/* 左侧边栏：可折叠 */}
        {!sidebarCollapsed && (
          <div className="w-[20%] min-w-[200px] overflow-y-auto">
            <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(true)} />
          </div>
        )}

        {/* 右侧主内容 */}
        <main className="flex-1 overflow-y-auto bg-white rounded-tl-lg p-4">
          {sidebarCollapsed && (
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 mb-2"
              onClick={() => setSidebarCollapsed(false)}
              title="展开侧边栏"
            >
              <PanelLeftOpen className="h-4 w-4" />
            </Button>
          )}
          <Suspense fallback={<div className="p-8 text-center text-gray-400">加载中...</div>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </div>
    </Toaster>
  )
}

export default MainLayout
