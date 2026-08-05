import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CalendarIcon, FolderOpen, Loader2 } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { toast } from '@/components/ui/toast'
import { Calendar } from '@/components/ui/calendar'
import { TimePicker } from '@/components/ui/time-picker'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import ChatInput from '@/components/ChatInput'
import { cn } from '@/lib/utils'
import { useScheduledTaskStore } from '@/store/scheduledTasks'
import { useChatStore } from '@/store/user'
import {
  cronToDatetime,
  datetimeToCron,
  formatCron,
  intervalToCron,
  isSingleCron,
  parseIntervalCron,
  prefillPeriod,
} from './cron'
import { createScheduledTask, fetchScheduledTask, updateScheduledTask } from './http'
import type { ScheduledTaskPayload } from './types'

/** 执行周期模式：按周期 / 按间隔 / 单次 */
type ScheduleMode = 'period' | 'interval' | 'single'
/** 按周期子类型：每天 / 每周 / 每月 */
type PeriodCycle = 'daily' | 'weekly' | 'monthly'
/** 按间隔单位 */
type IntervalUnit = 'minute' | 'hour' | 'day'

/** 默认工作空间：当前项目 workspace 目录 */
const DEFAULT_WORKSPACE = import.meta.env.VITE_DEFAULT_WORKSPACE ?? './workspace'
/** 星期按钮文案（index 0 = 周日，与 cron 的 0/7=周日 对齐） */
const WEEKDAY_LABELS = ['日', '一', '二', '三', '四', '五', '六']

/** 'YYYY-MM-DD' → 本地 Date（避免裸日期字符串被按 UTC 解析导致时区偏移） */
function toLocalDate(s: string): Date {
  return new Date(`${s}T00:00:00`)
}

/** 本地 Date → 'YYYY-MM-DD' */
function toDateStr(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 按周期子类型的选中展示文案（value → 中文） */
const PERIOD_CYCLE_LABELS: Record<PeriodCycle, string> = {
  daily: '每天',
  weekly: '每周',
  monthly: '每月',
}

/** 按间隔单位的选中展示文案（value → 中文） */
const INTERVAL_UNIT_LABELS: Record<IntervalUnit, string> = {
  minute: '分钟',
  hour: '小时',
  day: '天',
}

/**
 * 创建/编辑定时任务页面
 *
 * 上下布局：上部为头部（左侧标题 + 右侧「取消并返回 / 保存」），
 * 下部为表单内容区（名称 / 工作空间 / 任务描述 / 执行周期）。
 * 路由携带 id → 修改模式（拉详情回显）；未携带 → 新增模式。
 * 执行周期三种模式（按周期/按间隔/单次）统一序列化为 cron 提交。
 */
function CreateTask() {
  const navigate = useNavigate()
  const { id } = useParams<{ id?: string }>()
  const isEdit = Boolean(id)

  // ---- 表单状态 ----
  const [name, setName] = useState('')
  const [workspace, setWorkspace] = useState(DEFAULT_WORKSPACE)
  const [description, setDescription] = useState('')
  const [mode, setMode] = useState<ScheduleMode>('period')
  // 按周期
  const [periodCycle, setPeriodCycle] = useState<PeriodCycle>('daily')
  const [periodTime, setPeriodTime] = useState('09:00')
  const [periodWeekdays, setPeriodWeekdays] = useState<number[]>([1, 2, 3, 4, 5])
  const [periodDayOfMonth, setPeriodDayOfMonth] = useState(1)
  // 按间隔
  const [intervalValue, setIntervalValue] = useState(30)
  const [intervalUnit, setIntervalUnit] = useState<IntervalUnit>('minute')
  // 单次（日期 + 时间分开存，日期用 shadcn Calendar 选择）
  const [singleDate, setSingleDate] = useState('')
  const [singleTime, setSingleTime] = useState('09:00')
  // 单次日期选择面板开关（受控，避免首次点击不弹开）
  const [calendarOpen, setCalendarOpen] = useState(false)

  // ---- 请求状态 ----
  const [loading, setLoading] = useState(false) // 编辑详情加载
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<Partial<Record<'name' | 'schedule', string>>>({})

  // ---- cron 派生：三种模式统一序列化为 cron ----
  const cron = useMemo(() => {
    if (mode === 'interval') return intervalToCron(intervalValue, intervalUnit)
    if (mode === 'single') return datetimeToCron(singleDate ? `${singleDate} ${singleTime}` : '')
    const [hh, mm] = periodTime.split(':').map(Number)
    if (periodCycle === 'daily') return `${mm} ${hh} * * *`
    if (periodCycle === 'weekly') {
      if (periodWeekdays.length === 0) return ''
      return `${mm} ${hh} * * ${[...periodWeekdays].sort((a, b) => a - b).join(',')}`
    }
    return `${mm} ${hh} ${periodDayOfMonth} * *`
  }, [mode, intervalValue, intervalUnit, singleDate, singleTime, periodTime, periodCycle, periodWeekdays, periodDayOfMonth])

  // ---- 编辑模式：拉详情回显 ----
  useEffect(() => {
    if (!id) return
    let cancelled = false
    setLoading(true)
    fetchScheduledTask(id)
      .then((task) => {
        if (cancelled) return
        setName(task.title ?? '')
        setWorkspace(task.workspace || DEFAULT_WORKSPACE)
        setDescription(task.description ?? '')
        // 反推执行周期模式：按间隔 → 单次 → 按周期（复杂 cron 保持默认子控件，靠预览回显原始规则）
        const itv = parseIntervalCron(task.cron)
        if (itv) {
          setMode('interval')
          setIntervalValue(itv.value)
          setIntervalUnit(itv.unit)
          return
        }
        if (isSingleCron(task.cron)) {
          setMode('single')
          const dt = cronToDatetime(task.cron) // 'YYYY-MM-DDTHH:mm'
          const [d, t] = dt.split('T')
          setSingleDate(d ?? '')
          setSingleTime(t ?? '')
          return
        }
        setMode('period')
        const p = prefillPeriod(task.cron)
        if (p) {
          setPeriodTime(p.time)
          setPeriodCycle(p.cycle)
          setPeriodWeekdays(p.weekdays)
          setPeriodDayOfMonth(p.dayOfMonth)
        }
      })
      .catch(() => {
        // 详情获取失败：异常已由拦截器统一 toast，直接返回列表
        if (!cancelled) navigate('/timeTask')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id, navigate])

  // ---- 校验 ----
  function validate(): boolean {
    const next: typeof errors = {}
    if (!name.trim()) next.name = '请输入任务名称'
    if (!cron) {
      if (mode === 'interval' && intervalValue <= 0) next.schedule = '间隔必须大于 0'
      else if (mode === 'period' && periodCycle === 'weekly' && periodWeekdays.length === 0)
        next.schedule = '请至少选择一个执行日'
      else if (mode === 'single' && !singleDate) next.schedule = '请选择执行日期'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  // ---- 工作空间目录选择（Electron 目录选择器，仅可选文件夹）----
  async function handlePickWorkspace() {
    if (!window.dialog?.selectDirectory) return // 非 Electron 环境下静默降级为手动输入
    const dir = await window.dialog.selectDirectory()
    if (dir) setWorkspace(dir)
  }

  // ---- 保存（新增 / 修改）----
  async function handleSave() {
    if (!validate()) return
    const payload: ScheduledTaskPayload = {
      title: name.trim(),
      description,
      cron,
      workspace: workspace.trim() || DEFAULT_WORKSPACE,
      userId: useChatStore.getState().user_id,
    }
    setSaving(true)
    try {
      if (isEdit && id) await updateScheduledTask(id, payload)
      else await createScheduledTask(payload)
      toast.add({ type: 'success', title: isEdit ? '保存成功' : '创建成功' })
      // 保存后刷新列表数据，返回列表页
      await useScheduledTaskStore.getState().fetchTasks('refresh')
      navigate('/timeTask')
    } catch {
      // 异常已由拦截器统一 toast
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* 头部：左标题 + 右操作区 */}
      <div className="flex items-center justify-between border-b px-6 py-3">
        <div className="text-base font-medium">
          {isEdit ? (name || '编辑定时任务') : '添加定时任务'}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => navigate('/timeTask')} disabled={saving}>
            取消并返回
          </Button>
          <Button onClick={handleSave} disabled={saving || loading}>
            {saving && <Loader2 className="size-4 animate-spin" data-icon="inline-start" />}
            {saving ? '保存中...' : '保存'}
          </Button>
        </div>
      </div>

      {/* 内容区：表单 */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <Spinner />
          </div>
        ) : (
          <FieldGroup className="w-full px-6 py-6">
            {/* 名称 */}
            <Field>
              <FieldLabel htmlFor="task-name">名称</FieldLabel>
              <FieldContent>
                <Input
                  id="task-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="请输入任务名称"
                />
                {errors.name && <FieldError>{errors.name}</FieldError>}
              </FieldContent>
            </Field>

            {/* 工作空间（文件夹路径，默认为当前项目 workspace 目录） */}
            <Field>
              <FieldLabel htmlFor="task-workspace">工作空间</FieldLabel>
              <FieldContent>
                <div className="flex items-center gap-2">
                  <Input
                    id="task-workspace"
                    value={workspace}
                    onChange={(e) => setWorkspace(e.target.value)}
                    placeholder="工作目录，默认为当前项目工作空间"
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handlePickWorkspace}
                    disabled={saving}
                  >
                    <FolderOpen className="size-4" data-icon="inline-start" />
                    选择文件夹
                  </Button>
                </div>
              </FieldContent>
            </Field>

            {/* 任务描述：复用 ChatInput，无发送按钮、Enter 换行、铺满宽度 */}
            <Field>
              <FieldLabel>任务描述</FieldLabel>
              <FieldContent>
                <ChatInput
                  value={description}
                  onChange={setDescription}
                  placeholder="描述这个定时任务要做什么..."
                  showToolbar={true}
                  showSend={false}
                  fluid
                />
              </FieldContent>
            </Field>

            {/* 执行周期 */}
            <Field>
              <FieldLabel>执行周期</FieldLabel>
              <FieldContent>
                <RadioGroup value={mode} onValueChange={(v) => setMode(v as ScheduleMode)}>
                  {(['period', 'interval', 'single'] as const).map((m) => (
                    <label key={m} className="flex items-center gap-2">
                      <RadioGroupItem value={m} />
                      <span className="text-sm">
                        {m === 'period' ? '按周期' : m === 'interval' ? '按间隔' : '单次'}
                      </span>
                    </label>
                  ))}
                </RadioGroup>

                {/* 按周期：每天/每周/每月 + 时间 */}
                {mode === 'period' && (
                  <div className="flex flex-col gap-3 pt-2">
                    <div className="flex items-center gap-2">
                      <Select
                        value={periodCycle}
                        onValueChange={(v) => setPeriodCycle(v as PeriodCycle)}
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue>
                            {(v) => PERIOD_CYCLE_LABELS[v as PeriodCycle] ?? String(v ?? '')}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="daily">每天</SelectItem>
                          <SelectItem value="weekly">每周</SelectItem>
                          <SelectItem value="monthly">每月</SelectItem>
                        </SelectContent>
                      </Select>
                      <TimePicker value={periodTime} onChange={setPeriodTime} />
                    </div>
                    {periodCycle === 'weekly' && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {WEEKDAY_LABELS.map((label, i) => {
                          const active = periodWeekdays.includes(i)
                          return (
                            <Button
                              key={i}
                              size="sm"
                              variant={active ? 'default' : 'outline'}
                              onClick={() =>
                                setPeriodWeekdays((prev) =>
                                  active ? prev.filter((d) => d !== i) : [...prev, i],
                                )
                              }
                            >
                              {label}
                            </Button>
                          )
                        })}
                      </div>
                    )}
                    {periodCycle === 'monthly' && (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">每月</span>
                        <Input
                          type="number"
                          min={1}
                          max={31}
                          className="w-20"
                          value={periodDayOfMonth}
                          onChange={(e) => setPeriodDayOfMonth(Number(e.target.value))}
                        />
                        <span className="text-sm text-muted-foreground">日</span>
                      </div>
                    )}
                  </div>
                )}

                {/* 按间隔：每 N 分钟/小时/天 */}
                {mode === 'interval' && (
                  <div className="flex items-center gap-2 pt-2">
                    <span className="text-sm text-muted-foreground">每</span>
                    <Input
                      type="number"
                      min={1}
                      className="w-20"
                      value={intervalValue}
                      onChange={(e) => setIntervalValue(Number(e.target.value))}
                    />
                    <Select
                      value={intervalUnit}
                      onValueChange={(v) => setIntervalUnit(v as IntervalUnit)}
                    >
                      <SelectTrigger className="w-24">
                        <SelectValue>
                          {(v) => INTERVAL_UNIT_LABELS[v as IntervalUnit] ?? String(v ?? '')}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="minute">分钟</SelectItem>
                        <SelectItem value="hour">小时</SelectItem>
                        <SelectItem value="day">天</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}

                {/* 单次：shadcn Calendar 选日期 + TimePicker 选时间 */}
                {mode === 'single' && (
                  <div className="flex items-center gap-2 pt-2">
                    <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                      <PopoverTrigger
                        className={cn(
                          buttonVariants({ variant: 'outline' }),
                          'w-44 justify-start gap-2 font-normal',
                        )}
                      >
                        <CalendarIcon className="size-4" />
                        {singleDate || <span className="text-muted-foreground">选择日期</span>}
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={singleDate ? toLocalDate(singleDate) : undefined}
                          onSelect={(d) => {
                            setSingleDate(d ? toDateStr(d) : '')
                            setCalendarOpen(false)
                          }}
                        />
                      </PopoverContent>
                    </Popover>
                    <TimePicker value={singleTime} onChange={setSingleTime} />
                  </div>
                )}

                {/* cron 可读预览 */}
                {cron && <FieldDescription>执行规则：{formatCron(cron)}</FieldDescription>}
                {errors.schedule && <FieldError>{errors.schedule}</FieldError>}
              </FieldContent>
            </Field>
          </FieldGroup>
        )}
      </div>
    </div>
  )
}

export default CreateTask
