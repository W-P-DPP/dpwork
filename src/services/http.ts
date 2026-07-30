import axios from 'axios'
import { toast } from '@/components/ui/toast'

const http = axios.create({
  baseURL: import.meta.env.VITE_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
})

/** 请求拦截器 */
http.interceptors.request.use(
  (config) => {
    // TODO: 注入 token 等鉴权信息
    return config
  },
  (error) => {
    return Promise.reject(error)
  },
)

/**
 * 统一响应结构
 * { code: number, msg: string, data: T, timestamp: number }
 */
http.interceptors.response.use(
  (response) => {
    const { code, msg, data } = response.data

    // code 不为 200 视为业务异常
    if (code !== 200) {
      toast.add({
        type: 'error',
        title: '请求异常',
        description: msg || '未知错误',
      })
      return Promise.reject(new Error(msg || '请求异常'))
    }

    // 正常响应，解构 data 交给下游
    return data
  },
  (error) => {
    // 网络/HTTP 异常
    const message = error.response?.data?.msg || error.message || '网络异常'

    toast.add({
      type: 'error',
      title: '网络异常',
      description: message,
    })

    return Promise.reject(error)
  },
)

export default http
