import { Suspense } from 'react'
import { Outlet } from 'react-router-dom'

function MainLayout() {
  return (
    <div className="min-h-screen">
      <main>
        <Suspense fallback={<div className="p-8 text-center text-gray-400">加载中...</div>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}

export default MainLayout
