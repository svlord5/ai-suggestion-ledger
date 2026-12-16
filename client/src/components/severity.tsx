import type { Severity } from "@/lib/api"
import { cn } from "@/lib/utils"

export const SEVERITY_ORDER: Severity[] = ["critical", "high", "medium", "low", "info"]

/** Marker colours (map, charts). */
export const SEVERITY_HEX: Record<Severity, string> = {
  critical: "#da1e28",
  high: "#ff832b",
  medium: "#f1c21b",
  low: "#0f62fe",
  info: "#8d8d8d",
}

/** Tinted tag: light background, strong text. Status is never shown by colour alone. */
const TAG: Record<Severity, string> = {
  critical: "bg-[#fff1f1] text-[#a2191f] dark:bg-[#a2191f]/30 dark:text-[#ffb3b8]",
  high: "bg-[#fff2e8] text-[#8a3800] dark:bg-[#8a3800]/40 dark:text-[#ffb784]",
  medium: "bg-[#fcf4d6] text-[#684e00] dark:bg-[#684e00]/40 dark:text-[#fddc69]",
  low: "bg-[#edf5ff] text-[#0043ce] dark:bg-[#0043ce]/30 dark:text-[#a6c8ff]",
  info: "bg-[#f4f4f4] text-[#525252] dark:bg-[#393939] dark:text-[#c6c6c6]",
}

export function SeverityTag({ severity, className }: { severity: Severity; className?: string }) {
  return (
    <span className={cn("inline-flex h-5 items-center rounded-full px-2 text-xs font-medium capitalize", TAG[severity], className)}>
      {severity}
    </span>
  )
}
