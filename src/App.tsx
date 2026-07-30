import { useEffect } from 'react'
import { createHashRouter, RouterProvider } from 'react-router-dom'
import routes from '@/router'
import { useCommandsStore } from '@/store/commands'
import './App.css'

const router = createHashRouter(routes)

function App() {
  const init = useCommandsStore((s) => s.init)

  useEffect(() => {
    init()
  }, [init])

  return <RouterProvider router={router} />
}

export default App
