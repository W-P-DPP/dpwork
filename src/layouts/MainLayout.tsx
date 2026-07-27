import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import TitleBar from '@/components/TitleBar'

function MainLayout() {
  return (
    <div className="min-h-screen pt-10">
      <TitleBar appName={import.meta.env.VITE_APP_NAME}>
        {/* 👇 在这里添加自定义菜单项，它们会显示在应用名称旁边 */}
        {/* 示例：
        <button className="titlebar-menu-item">文件</button>
        <button className="titlebar-menu-item">编辑</button>
        <button className="titlebar-menu-item">帮助</button>
        */}
      </TitleBar>
      <main>
        <Suspense fallback={<div className="p-8 text-center text-gray-400">加载中...</div>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}

export default MainLayout
