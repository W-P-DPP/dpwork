import { useState, useCallback, useEffect, useRef } from 'react'
import { Loader2, RefreshCw, Search, Settings, Trash2 } from 'lucide-react'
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
import Installed from './Installed'
import Marketplace from './Marketplace'
import { fetchSkills, fetchSubscriptions, deleteSubscriptionsBatch } from './http'
import { useChatStore } from '@/store/user'
import type { Skill, Subscription } from './types'

function Market() {
  const userId = useChatStore((s) => s.user_id)

  // 当前 tab
  const [activeTab, setActiveTab] = useState('installed')
  const activeTabRef = useRef('installed')

  // marketplace 状态
  const [skills, setSkills] = useState<Skill[]>([])
  const [loading, setLoading] = useState(false)

  // installed 状态
  const [installedSubscriptions, setInstalledSubscriptions] = useState<Subscription[]>([])
  const [installedLoading, setInstalledLoading] = useState(false)
  const [selectedSkillKeys, setSelectedSkillKeys] = useState<Set<string>>(new Set())
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const handleTabChange = useCallback(async (value: string) => {
    if (value === activeTabRef.current) return
    activeTabRef.current = value
    setActiveTab(value)

    if (value === 'marketplace') {
      setLoading(true)
      try {
        const data = await fetchSkills()
        setSkills(data.list)
      } catch {
        // 异常已在拦截器中统一处理
      } finally {
        setLoading(false)
      }
    }

    if (value === 'installed') {
      setInstalledLoading(true)
      try {
        const data = await fetchSubscriptions(userId)
        setInstalledSubscriptions(data.subscriptions)
        setSelectedSkillKeys(new Set())
      } catch {
        // 异常已在拦截器中统一处理
      } finally {
        setInstalledLoading(false)
      }
    }
  }, [userId])

  // 首次进入默认 tab（installed）时获取订阅
  const initialFetched = useRef(false)
  useEffect(() => {
    if (initialFetched.current) return
    initialFetched.current = true
    setInstalledLoading(true)
    fetchSubscriptions(userId)
      .then((data) => setInstalledSubscriptions(data.subscriptions))
      .catch(() => {})
      .finally(() => setInstalledLoading(false))
  }, [userId])

  const handleToggleSelect = useCallback((skillKey: string) => {
    setSelectedSkillKeys((prev) => {
      const next = new Set(prev)
      if (next.has(skillKey)) {
        next.delete(skillKey)
      } else {
        next.add(skillKey)
      }
      return next
    })
  }, [])

  const handleDeleteClick = useCallback(() => {
    if (selectedSkillKeys.size === 0) return
    setDeleteDialogOpen(true)
  }, [selectedSkillKeys])

  const handleRefresh = useCallback(async () => {
    setRefreshing(true)
    try {
      if (activeTabRef.current === 'installed') {
        const data = await fetchSubscriptions(userId)
        setInstalledSubscriptions(data.subscriptions)
        setSelectedSkillKeys(new Set())
      } else {
        const data = await fetchSkills()
        setSkills(data.list)
      }
    } catch {
      // 异常已在拦截器中统一处理
    } finally {
      setRefreshing(false)
    }
  }, [userId])

  const handleDeleteConfirm = useCallback(async () => {
    if (selectedSkillKeys.size === 0) return

    setDeleting(true)
    console.log('handleDeleteConfirm',selectedSkillKeys)

    // Step 1: 先清理本地文件，任一失败则中止
    for (const skillKey of selectedSkillKeys) {
      const sub = installedSubscriptions.find((s) => s.skillKey === skillKey)
          console.log('handleDeleteConfirm',sub)

      const folders = sub?.skill.folders ?? []
      try {
        await window.skills.delete( folders)
      } catch (err: any) {
        toast.add({
          type: 'error',
          title: '删除失败',
          description: `${sub?.skill.name ?? skillKey} 本地文件删除失败：${err?.message ?? '未知错误'}`,
        })
        setDeleting(false)
        setDeleteDialogOpen(false)
        return
      }
    }

    // Step 2: 本地文件全部清理成功，调用 API 删除订阅
    const items = Array.from(selectedSkillKeys).map((skillKey) => ({
      userId,
      skillKey,
    }))

    try {
      await deleteSubscriptionsBatch({ items })
      toast.add({
        type: 'success',
        title: '删除成功',
        description: `已删除 ${selectedSkillKeys.size} 个技能`,
      })
      setSelectedSkillKeys(new Set())
      // 刷新列表
      const data = await fetchSubscriptions(userId)
      setInstalledSubscriptions(data.subscriptions)
    } catch {
      // API 异常已在拦截器中统一处理
    } finally {
      setDeleting(false)
      setDeleteDialogOpen(false)
    }
  }, [selectedSkillKeys, installedSubscriptions, userId])

  const isInstalledTab = activeTab === 'installed'
  const hasSelection = selectedSkillKeys.size > 0

  const selectedForDelete = installedSubscriptions
    .filter((sub) => selectedSkillKeys.has(sub.skillKey))
    .map((sub) => sub.skill.name)

  return (
    <div className="flex flex-col h-full">
      <Tabs defaultValue="installed" onValueChange={handleTabChange} className="flex-1 min-h-0 flex-col">
        {/* 头部：左侧 Tabs + 右侧操作 */}
        <div className="flex items-center justify-between">
          <TabsList variant="default">
            <TabsTrigger value="installed">已安装</TabsTrigger>
            <TabsTrigger value="marketplace">市场</TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input className="pl-8 h-8 w-48" placeholder="搜索..." />
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              title="刷新"
              disabled={refreshing}
              onClick={handleRefresh}
            >
              <RefreshCw className={`size-4 ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
            {isInstalledTab && (
              <Button
                variant="ghost"
                size="icon-sm"
                title="删除"
                disabled={!hasSelection}
                onClick={handleDeleteClick}
              >
                <Trash2 className="size-4" />
              </Button>
            )}
            <Button variant="ghost" size="icon" disabled>
              <Settings className="size-4" />
            </Button>
          </div>
        </div>

        {/* 内容区：占满剩余空间 */}
        <TabsContent value="installed" className="h-full">
          <Installed
            subscriptions={installedSubscriptions}
            loading={installedLoading}
            selectedKeys={selectedSkillKeys}
            onToggleSelect={handleToggleSelect}
          />
        </TabsContent>
        <TabsContent value="marketplace" className="h-full">
          <Marketplace skills={skills} loading={loading} />
        </TabsContent>
      </Tabs>

      {/* 删除确认弹框 */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>确认删除</AlertDialogTitle>
            <AlertDialogDescription>
              {selectedForDelete.length === 1 ? (
                <>确定要删除技能「{selectedForDelete[0]}」吗？此操作将同时删除本地文件。</>
              ) : (
                <>
                  确定要删除以下 {selectedForDelete.length} 个技能吗？此操作将同时删除本地文件。
                  <span className="mt-1 block text-xs">{selectedForDelete.join('、')}</span>
                </>
              )}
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

export default Market
