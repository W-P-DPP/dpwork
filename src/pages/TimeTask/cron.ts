import cronstrue from 'cronstrue/i18n'
import { CronExpressionParser } from 'cron-parser'

/** cron 表达式 → 中文可读描述；解析失败原样返回 */
export function formatCron(cron: string): string {
  if (!cron) return '-'
  try {
    return cronstrue.toString(cron, { locale: 'zh_CN', use24HourTimeFormat: true })
  } catch {
    return cron
  }
}

/** cron 表达式 → 下次执行时间；解析失败返回 null */
export function getNextRunTime(cron: string, now = new Date()): Date | null {
  if (!cron) return null
  try {
    // 按本地时区计算（cron 语义为本地时间，与 formatCron 描述一致）
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    return CronExpressionParser.parse(cron, { currentDate: now, tz }).next().toDate()
  } catch {
    return null
  }
}

/** 按间隔：分钟/小时/天 → cron（三种模式统一序列化为 cron）；非法间隔返回空串 */
export function intervalToCron(value: number, unit: 'minute' | 'hour' | 'day'): string {
  if (!Number.isFinite(value) || value <= 0) return ''
  switch (unit) {
    case 'minute':
      return `*/${value} * * * *`
    case 'hour':
      return `0 */${value} * * *`
    case 'day':
      return `0 0 */${value} * *`
  }
}

/** 单次执行时间（本地时间）→ cron（分 时 日 月 *）。兼容 "YYYY-MM-DD HH:mm" 与 "YYYY-MM-DDTHH:mm" */
export function datetimeToCron(datetimeStr: string): string {
  const d = new Date(datetimeStr.replace('T', ' '))
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getMinutes()} ${d.getHours()} ${d.getDate()} ${d.getMonth() + 1} *`
}

/** 尝试从 cron 反推「按间隔」模式；不匹配返回 null */
export function parseIntervalCron(
  cron: string,
): { value: number; unit: 'minute' | 'hour' | 'day' } | null {
  const p = cron.trim().split(/\s+/)
  if (p.length !== 5) return null
  if (p[0]?.startsWith('*/')) {
    const v = Number(p[0].slice(2))
    if (v > 0 && p[1] === '*' && p[2] === '*' && p[3] === '*' && p[4] === '*')
      return { value: v, unit: 'minute' }
  }
  if (p[0] === '0' && p[1]?.startsWith('*/')) {
    const v = Number(p[1].slice(2))
    if (v > 0 && p[2] === '*' && p[3] === '*' && p[4] === '*')
      return { value: v, unit: 'hour' }
  }
  if (p[0] === '0' && p[1] === '0' && p[2]?.startsWith('*/')) {
    const v = Number(p[2].slice(2))
    if (v > 0 && p[3] === '*' && p[4] === '*')
      return { value: v, unit: 'day' }
  }
  return null
}

/** 单次 cron（mm hh dd MM *，星期为 *） */
export function isSingleCron(cron: string): boolean {
  const p = cron.trim().split(/\s+/)
  if (p.length !== 5) return false
  const [min, hour, dom, mon, dow] = p
  return (
    /^\d+$/.test(min) &&
    /^\d+$/.test(hour) &&
    /^\d+$/.test(dom) &&
    /^\d+$/.test(mon) &&
    dow === '*'
  )
}

/** 单次 cron → 原生 datetime-local 值（YYYY-MM-DDTHH:mm）。cron 无年份，用当前年份回填 */
export function cronToDatetime(cron: string): string {
  const p = cron.trim().split(/\s+/)
  if (p.length !== 5) return ''
  const now = new Date()
  const mm = p[0] === '*' ? now.getMinutes() : Number(p[0])
  const hh = p[1] === '*' ? now.getHours() : Number(p[1])
  const dd = p[2] === '*' ? now.getDate() : Number(p[2])
  const MM = p[3] === '*' ? now.getMonth() + 1 : Number(p[3])
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(MM)}-${pad(dd)}T${pad(hh)}:${pad(mm)}`
}

/** 展开星期字段（cron：0/7=周日，1-6=周一至周六；支持 1-5 / 1,3 / 5）→ 0 基数组（0=周日） */
function expandDow(dow: string): number[] {
  const days: number[] = []
  for (const part of dow.split(',')) {
    if (/^\d+$/.test(part)) days.push(Number(part) % 7)
    else if (/^\d+-\d+$/.test(part)) {
      const [a, b] = part.split('-').map(Number)
      for (let d = a; d <= b; d++) days.push(d % 7)
    }
  }
  return [...new Set(days)].sort((a, b) => a - b)
}

/** 按周期 cron（每天/每周/每月）→ 回填子控件；复杂 cron 返回 null（此时保持默认值 + 用 formatCron 回显） */
export function prefillPeriod(
  cron: string,
): { time: string; cycle: 'daily' | 'weekly' | 'monthly'; weekdays: number[]; dayOfMonth: number } | null {
  const p = cron.trim().split(/\s+/)
  if (p.length !== 5) return null
  const [min, hour, dom, mon, dow] = p
  if (mon !== '*' || min === '*' || hour === '*') return null
  const pad = (n: number) => String(n).padStart(2, '0')
  const time = `${pad(Number(hour))}:${pad(Number(min))}`
  if (dom === '*' && dow === '*') return { time, cycle: 'daily', weekdays: [], dayOfMonth: 1 }
  if (dom === '*') {
    const weekdays = expandDow(dow)
    if (weekdays.length) return { time, cycle: 'weekly', weekdays, dayOfMonth: 1 }
  }
  if (dow === '*' && /^\d+$/.test(dom))
    return { time, cycle: 'monthly', weekdays: [], dayOfMonth: Number(dom) }
  return null
}
