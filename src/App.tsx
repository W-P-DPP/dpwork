import { useEffect } from 'react'
import { createHashRouter, RouterProvider } from 'react-router-dom'
import routes from '@/router'
import { useCommandsStore } from '@/store/commands'
import { initGlobalEvents } from '@/utils/initEvents'
import './App.css'

const router = createHashRouter(routes)

function App() {
  const init = useCommandsStore((s) => s.init)

  useEffect(() => {
    init()
  }, [init])

  // 启动全局初始化事件（含系统级定时任务轮询），卸载时自动清理
  useEffect(() => initGlobalEvents(), [])

  return <RouterProvider router={router} />
}

export default App
