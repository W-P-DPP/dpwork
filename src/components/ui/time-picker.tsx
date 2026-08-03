"use client"

import * as React from "react"
import { ClockIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { ScrollArea } from "@/components/ui/scroll-area"

/** 生成 [start, end] 的两位数数组（如 ['00', '01', ...]） */
function range(start: number, end: number): string[] {
  return Array.from({ length: end - start + 1 }, (_, i) =>
    String(start + i).padStart(2, "0"),
  )
}

const HOURS = range(0, 23)
const MINUTES = range(0, 59)

interface TimePickerProps {
  /** 当前时间值 'HH:MM' */
  value: string
  /** 变更回调，参数为 'HH:MM' */
  onChange: (time: string) => void
  className?: string
}

/** 小时/分钟可滚动列（shadcn 时间选择器交互） */
function TimeColumn({
  label,
  values,
  value,
  onValueChange,
}: {
  label: string
  values: string[]
  value: string
  onValueChange: (v: string) => void
}) {
  const activeRef = React.useRef<HTMLButtonElement>(null)

  // 选中项自动滚动到可视区域
  React.useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest" })
  }, [value])

  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className="text-xs text-muted-foreground">{label}</span>
      <ScrollArea className="h-48 w-16">
        <div className="flex flex-col gap-0.5 p-1">
          {values.map((v) => {
            const active = v === value
            return (
              <button
                key={v}
                ref={active ? activeRef : undefined}
                type="button"
                className={cn(
                  "flex h-7 w-full items-center justify-center rounded-md text-sm select-none",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
                onClick={() => onValueChange(v)}
              >
                {v}
              </button>
            )
          })}
        </div>
      </ScrollArea>
    </div>
  )
}

/**
 * shadcn 风格时间选择器：Popover 触发器展示当前时间，
 * 面板内为小时/分钟两列可滚动选择，替代原生 `<input type="time">`。
 */
function TimePicker({ value, onChange, className }: TimePickerProps) {
  const [open, setOpen] = React.useState(false)
  const [hh, mm] = (value || "09:00").split(":")
  const hour = HOURS.includes(hh) ? hh : "09"
  const minute = MINUTES.includes(mm) ? mm : "00"

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className={cn(
          buttonVariants({ variant: "outline" }),
          "w-28 justify-start gap-2 font-normal",
          className,
        )}
      >
        <ClockIcon className="size-4" />
        {value || "选择时间"}
      </PopoverTrigger>
      <PopoverContent className="w-auto p-2" align="start">
        <div className="flex gap-2">
          <TimeColumn
            label="时"
            values={HOURS}
            value={hour}
            onValueChange={(h) => onChange(`${h}:${minute}`)}
          />
          <TimeColumn
            label="分"
            values={MINUTES}
            value={minute}
            onValueChange={(m) => onChange(`${hour}:${m}`)}
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}

export { TimePicker }
