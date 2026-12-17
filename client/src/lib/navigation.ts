import { FolderGit2Icon, LayoutGridIcon, ListChecksIcon, type LucideIcon } from "lucide-react"

export type View = "dashboard" | "suggestions" | "projects"

/** Sidebar groups, also used for the page picker on small screens. */
export const NAV: { group: string; items: { id: View; label: string; icon: LucideIcon }[] }[] = [
  {
    group: "Ledger",
    items: [
      { id: "dashboard", label: "Dashboard", icon: LayoutGridIcon },
      { id: "suggestions", label: "Suggestions", icon: ListChecksIcon },
    ],
  },
  { group: "Setup", items: [{ id: "projects", label: "Projects", icon: FolderGit2Icon }] },
]

export const PAGES: Record<View, { title: string; description: string }> = {
  dashboard: {
    title: "Dashboard",
    description: "How often AI suggestions are accepted, how much they need editing, how they were verified, and how many later caused bugs.",
  },
  suggestions: { title: "Suggestions", description: "Every AI suggestion you've logged. Select a row to see the details, edit it, or flag it as having caused a bug." },
  projects: { title: "Projects", description: "The codebases your suggestions belong to. Deleting a project deletes its suggestions." },
}

export function viewFromHash(hash: string): View {
  const v = hash.replace(/^#/, "")
  return v in PAGES ? (v as View) : "dashboard"
}
