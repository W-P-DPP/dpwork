import { useLocation, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'

function NotFound() {
  const location = useLocation()
  const navigate = useNavigate()

  return (
    <div className="flex flex-col items-center justify-center h-full text-center">
      <h1 className="text-6xl font-bold text-gray-300 dark:text-gray-600">404</h1>
      <p className="mt-4 text-lg text-gray-500 dark:text-gray-400">页面未找到</p>
      <p className="mt-2 text-sm text-gray-400 dark:text-gray-500 max-w-md break-all">
        <code>{location.pathname}</code> 不是有效的路由
      </p>
      <Button
        variant="outline"
        className="mt-6"
        onClick={() => navigate('/', { replace: true })}
      >
        返回首页
      </Button>
    </div>
  )
}

export default NotFound
