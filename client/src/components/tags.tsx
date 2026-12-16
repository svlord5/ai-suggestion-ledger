import { BugIcon } from "lucide-react"

import type { Decision } from "@/lib/api"
import { DECISION_LABEL } from "@/lib/labels"
import { cn } from "@/lib/utils"

/** Chart and legend colours for each decision. */
export const DECISION_HEX: Record<Decision, string> = {
  ACCEPTED: "#24a148",
  EDITED: "#f1c21b",
  REJECTED: "#8d8d8d",
}

/** Tinted tag: light background, strong text. The label is always shown, so meaning never rests on colour alone. */
const TAG: Record<Decision, string> = {
  ACCEPTED: "bg-[#defbe6] text-[#0e6027] dark:bg-[#0e6027]/40 dark:text-[#6fdc8c]",
  EDITED: "bg-[#fcf4d6] text-[#684e00] dark:bg-[#684e00]/40 dark:text-[#fddc69]",
  REJECTED: "bg-[#f4f4f4] text-[#525252] dark:bg-[#393939] dark:text-[#c6c6c6]",
}

const base = "inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium whitespace-nowrap"

export function DecisionTag({ decision, className }: { decision: Decision; className?: string }) {
  return <span className={cn(base, TAG[decision], className)}>{DECISION_LABEL[decision]}</span>
}

export function BugTag({ className }: { className?: string }) {
  return (
    <span className={cn(base, "bg-[#fff1f1] text-[#a2191f] dark:bg-[#a2191f]/30 dark:text-[#ffb3b8]", className)}>
      <BugIcon className="size-3" /> Caused bug
    </span>
  )
}
