import { createHashRouter, RouterProvider } from 'react-router-dom'
import routes from '@/router'
import './App.css'

const router = createHashRouter(routes)

function App() {
  return <RouterProvider router={router} />
}

export default App
