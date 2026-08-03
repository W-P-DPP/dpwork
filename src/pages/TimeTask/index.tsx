import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, Trash2, LayoutTemplate, CalendarPlus, RefreshCw, Loader2 } from 'lucide-react'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { toast } from '@/components/ui/toast'
import TaskList from './TaskList'
import RunLogs from './RunLogs'
import { deleteScheduledTasks } from './http'
import { useScheduledTaskStore } from '@/store/scheduledTasks'
/**
 * 定时任务页面
 *
 * 上下布局：上部为定时任务头部（左侧 Tabs 切换 + 右侧功能区），
 * 下部为定时任务内容区（随 Tabs 切换展示任务列表 / 运行记录）。
 * 任务列表数据由全局 store 提供，App 启动时系统级每 5s 轮询。
 */
function TimeTask() {
  const navigate = useNavigate()
  // 当前 tab：任务列表 / 运行记录
  const [activeTab, setActiveTab] = useState('tasks')
  // 搜索关键词
  const [keyword, setKeyword] = useState('')
  // 任务列表多选（id 集合）
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  // 删除确认弹框
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  // 全局定时任务数据
  const tasks = useScheduledTaskStore((s) => s.tasks)
  const loading = useScheduledTaskStore((s) => s.loading)
  const refreshing = useScheduledTaskStore((s) => s.refreshing)
  const fetchTasks = useScheduledTaskStore((s) => s.fetchTasks)

  // 进入任务列表页面时拉取一次（轮询由 App 全局启动）
  useEffect(() => {
    void fetchTasks('initial')
  }, [fetchTasks])

  // tab 切换：切到任务列表时刷新
  const handleTabChange = useCallback(
    (value: string) => {
      setActiveTab(value)
      if (value === 'tasks') void fetchTasks('poll')
    },
    [fetchTasks],
  )

  const handleToggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  const handleRefresh = useCallback(() => {
    void fetchTasks('refresh')
  }, [fetchTasks])

  const handleDeleteClick = useCallback(() => {
    if (selectedIds.size === 0) return
    setDeleteDialogOpen(true)
  }, [selectedIds])

  const handleDeleteConfirm = useCallback(async () => {
    const ids = Array.from(selectedIds)
    if (ids.length === 0) return

    setDeleting(true)
    try {
      await deleteScheduledTasks(ids)
      toast.add({
        type: 'success',
        title: '删除成功',
        description: `已删除 ${ids.length} 个任务`,
      })
      setSelectedIds(new Set())
      // 删除后刷新列表
      await fetchTasks('refresh')
    } catch {
      // 异常已由拦截器统一 toast
    } finally {
      setDeleting(false)
      setDeleteDialogOpen(false)
    }
  }, [selectedIds, fetchTasks])

  const goCreateTask = useCallback(() => {
    navigate('/createTask')
  }, [navigate])

  return (
    <div className="flex flex-col h-full">
      <Tabs value={activeTab} onValueChange={handleTabChange} className="flex-1 min-h-0 flex-col">
        {/* 头部：左 Tabs + 右功能区 */}
        <div className="flex items-center justify-between">
          <TabsList variant="default">
            <TabsTrigger value="tasks">任务列表</TabsTrigger>
            <TabsTrigger value="logs">运行记录</TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            {/* 搜索 */}
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                className="pl-8 h-8 w-48"
                placeholder="搜索..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>
            {/* 刷新 */}
            <Button
              variant="ghost"
              size="icon-sm"
              title="刷新"
              disabled={refreshing}
              onClick={handleRefresh}
            >
              <RefreshCw className={`size-4 ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
            {/* 删除（无选中时禁用） */}
            <Button
              variant="ghost"
              size="icon-sm"
              title="删除"
              disabled={selectedIds.size === 0}
              onClick={handleDeleteClick}
            >
              <Trash2 className="size-4" />
            </Button>
            {/* 添加模板 */}
            <Button variant="outline">
              <LayoutTemplate data-icon="inline-start" />
              添加模板
            </Button>
            {/* 自定义任务 */}
            <Button onClick={()=>goCreateTask()}>
              <CalendarPlus data-icon="inline-start" />
              自定义任务
            </Button>
          </div>
        </div>

        {/* 内容区：占满剩余空间 */}
        <TabsContent value="tasks" className="h-full">
          <TaskList
            keyword={keyword}
            tasks={tasks}
            loading={loading}
            selectedIds={selectedIds}
            onToggleSelect={handleToggleSelect}
          />
        </TabsContent>
        <TabsContent value="logs" className="h-full">
          <RunLogs keyword={keyword} />
        </TabsContent>
      </Tabs>

      {/* 删除确认弹框 */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              确定要删除选中的 {selectedIds.size} 个定时任务吗？此操作不可撤销。
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>取消</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleting}
              onClick={handleDeleteConfirm}
            >
              {deleting && <Loader2 className="mr-1 size-4 animate-spin" />}
              {deleting ? '删除中...' : '确认删除'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default TimeTask
