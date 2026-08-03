import { type RouteObject } from 'react-router-dom'
import MainLayout from '@/layouts/MainLayout'

/**
 * 路由配置
 * path       — 路由路径
 * element    — 页面组件
 * children   — 子路由（嵌套在父级 layout 的 <Outlet /> 中渲染）
 * index      — 设为 true 表示默认子路由（替代 path: ''）
 * lazy       — 懒加载页面组件（路由级代码分割，按需加载）
 */
const routes: RouteObject[] = [
  {
    path: '/',
    element: <MainLayout />,
    children: [
      {
        index: true,
        lazy: async () => {
          const { default: Component } = await import('@/pages/Home')
          return { Component }
        },
      },
      {
        path: 'chat',
        lazy: async () => {
          const { default: Component } = await import('@/pages/Chat')
          return { Component }
        },
      },
      {
        path: 'market',
        lazy: async () => {
          const { default: Component } = await import('@/pages/Market')
          return { Component }
        },
      },
      {
        path: 'timeTask',
        lazy: async () => {
          const { default: Component } = await import('@/pages/TimeTask')
          return { Component }
        },
      },
      {
        // 可选 id：不带 → 新增；携带 → 修改（编辑详情回显）
        path: 'createTask/:id?',
        lazy: async () => {
          const { default: Component } = await import('@/pages/TimeTask/CreateTask')
          return { Component }
        },
      },
      {
        path: '*',
        lazy: async () => {
          const { default: Component } = await import('@/pages/NotFound')
          return { Component }
        },
      },
    ],
  },
]

export default routes
