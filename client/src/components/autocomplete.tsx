import { useMemo, useRef, useState, type ReactNode } from "react"

import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"
import { cn } from "@/lib/utils"

export interface SuggestionGroup {
  heading: string
  items: { value: string; hint?: string }[]
}

/**
 * Text input with a suggestion list. Typing filters the list; arrow keys move, Enter picks
 * the highlighted item (or submits the typed text), Escape closes.
 */
export function Autocomplete({
  id,
  value,
  onChange,
  onSubmit,
  groups,
  placeholder,
  icon,
  className,
}: {
  id?: string
  value: string
  onChange: (v: string) => void
  onSubmit?: (v: string) => void
  groups: SuggestionGroup[]
  placeholder?: string
  icon?: ReactNode
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const input = useRef<HTMLInputElement>(null)

  const shown = useMemo(() => {
    const q = value.trim().toLowerCase()
    return groups
      .map((g) => ({ ...g, items: g.items.filter((i) => !q || i.value.toLowerCase().includes(q)).slice(0, 6) }))
      .filter((g) => g.items.length)
  }, [groups, value])
  const flat = shown.flatMap((g) => g.items)

  function pick(v: string) {
    onChange(v)
    setOpen(false)
    setActive(-1)
    onSubmit?.(v)
  }

  return (
    <Popover open={open && flat.length > 0} onOpenChange={setOpen}>
      <PopoverAnchor asChild>
        <div className={cn("relative", className)}>
          {icon && <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">{icon}</span>}
          <input
            id={id}
            ref={input}
            value={value}
            placeholder={placeholder}
            autoComplete="off"
            role="combobox"
            aria-expanded={open}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              onChange(e.target.value)
              setOpen(true)
              setActive(-1)
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault()
                setOpen(true)
                setActive((a) => Math.min(a + 1, flat.length - 1))
              } else if (e.key === "ArrowUp") {
                e.preventDefault()
                setActive((a) => Math.max(a - 1, -1))
              } else if (e.key === "Enter") {
                e.preventDefault()
                if (open && active >= 0 && flat[active]) pick(flat[active].value)
                else {
                  setOpen(false)
                  onSubmit?.(value)
                }
              } else if (e.key === "Escape") {
                setOpen(false)
              }
            }}
            className={cn(
              "h-10 w-full rounded border border-input bg-card px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30",
              icon && "pl-9",
            )}
          />
        </div>
      </PopoverAnchor>
      <PopoverContent
        align="start"
        className="w-(--radix-popover-trigger-width) min-w-64 rounded p-1"
        onOpenAutoFocus={(e) => e.preventDefault()}
        onInteractOutside={(e) => {
          if (e.target === input.current) e.preventDefault()
        }}
      >
        <div className="max-h-72 overflow-y-auto" role="listbox">
          {shown.map((g) => (
            <div key={g.heading} className="py-1">
              <p className="px-2 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{g.heading}</p>
              {g.items.map((it) => {
                const idx = flat.indexOf(it)
                return (
                  <button
                    key={g.heading + it.value}
                    role="option"
                    aria-selected={idx === active}
                    onMouseEnter={() => setActive(idx)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(it.value)}
                    className={cn(
                      "flex w-full items-center justify-between gap-3 rounded-sm px-2 py-1.5 text-left text-sm",
                      idx === active && "bg-accent",
                    )}
                  >
                    <span className="truncate">{it.value}</span>
                    {it.hint && <span className="shrink-0 font-mono text-xs text-muted-foreground">{it.hint}</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}
