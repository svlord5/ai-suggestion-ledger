import { BugIcon, PencilIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"

import { BugTag, DecisionTag } from "@/components/tags"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError, type Suggestion } from "@/lib/api"
import { METHOD_LABEL, TASK_LABEL, TOOL_LABEL } from "@/lib/labels"
import { full } from "@/lib/time"

interface SheetProps {
  suggestion: Suggestion | null
  onClose: () => void
  onEdit: (s: Suggestion) => void
  onChanged: (s: Suggestion) => void
  onDeleted: (id: string) => void
}

/**
 * Side panel with everything about one suggestion, plus edit, bug flag and delete.
 * The body is keyed by the suggestion id, so opening another suggestion starts with fresh state.
 */
export function SuggestionSheet({ suggestion, onClose, ...actions }: SheetProps) {
  return (
    <Sheet open={!!suggestion} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="w-full gap-0 sm:max-w-xl">{suggestion && <SheetBody key={suggestion._id} s={suggestion} {...actions} />}</SheetContent>
    </Sheet>
  )
}

function SheetBody({ s, onEdit, onChanged, onDeleted }: Omit<SheetProps, "suggestion" | "onClose"> & { s: Suggestion }) {
  const [mode, setMode] = useState<"view" | "flag" | "delete">("view")
  const [notes, setNotes] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError("")
    try {
      await action()
      setMode("view")
    } catch (e) {
      setError((e as ApiError).message)
    } finally {
      setBusy(false)
    }
  }

  const kept = s.decision !== "REJECTED"

  return (
    <>
            <SheetHeader className="border-b">
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <DecisionTag decision={s.decision} />
                {s.causedBug && <BugTag />}
                <span>{full(s.createdAt)}</span>
              </div>
              <SheetTitle className="text-base">{s.title}</SheetTitle>
              <SheetDescription>
                {TOOL_LABEL[s.tool]} · {TASK_LABEL[s.taskType]} · {s.project?.name ?? "Unknown project"}
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-y-auto p-4">
              {s.causedBug && (
                <div className="rounded border-l-4 border-l-destructive bg-muted px-3 py-2 text-sm">
                  <p className="font-medium">Flagged as causing a bug{s.bugFlaggedAt ? ` · ${full(s.bugFlaggedAt)}` : ""}</p>
                  {s.bugNotes && <p className="mt-1 text-muted-foreground">{s.bugNotes}</p>}
                </div>
              )}

              <div className="grid grid-cols-3 gap-4">
                <Field label="Lines suggested">
                  <span className="font-mono">{s.linesSuggested}</span>
                </Field>
                <Field label="Lines kept">
                  <span className="font-mono">{s.linesKept}</span>
                </Field>
                <Field label="Kept">
                  <span className="font-mono">{s.linesSuggested ? `${Math.round((s.linesKept / s.linesSuggested) * 100)}%` : "—"}</span>
                </Field>
              </div>

              <Field label="Verified by">
                {s.verification.methods.length ? s.verification.methods.map((m) => METHOD_LABEL[m]).join(", ") : <span className="text-muted-foreground">Not verified</span>}
                {s.verification.notes && <span className="block text-muted-foreground">{s.verification.notes}</span>}
              </Field>
              {s.prompt && <Field label="Prompt">{s.prompt}</Field>}
              {s.summary && <Field label="What it suggested">{s.summary}</Field>}
              {s.filePath && (
                <Field label="File">
                  <code className="font-mono text-xs">{s.filePath}</code>
                </Field>
              )}

              {mode === "flag" && (
                <div className="space-y-2 rounded border p-3">
                  <p className="text-sm font-medium">What went wrong?</p>
                  <Textarea rows={3} value={notes} maxLength={2000} placeholder="Optional: what broke and how you found it" onChange={(e) => setNotes(e.target.value)} />
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setMode("view")}>
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={() => run(async () => onChanged(await api.setBug(s._id, { causedBug: true, bugNotes: notes.trim() || undefined })))}
                    >
                      Save bug flag
                    </Button>
                  </div>
                </div>
              )}

              {mode === "delete" && (
                <div className="space-y-2 rounded border border-destructive/40 p-3">
                  <p className="text-sm">Delete this suggestion? This can't be undone.</p>
                  <div className="flex justify-end gap-2">
                    <Button variant="outline" size="sm" onClick={() => setMode("view")}>
                      Cancel
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          await api.deleteSuggestion(s._id)
                          onDeleted(s._id)
                        })
                      }
                    >
                      Yes, delete
                    </Button>
                  </div>
                </div>
              )}

              {error && (
                <p className="text-sm text-destructive" role="alert">
                  {error}
                </p>
              )}
            </div>

            <SheetFooter className="flex-row flex-wrap border-t">
              <Button variant="outline" onClick={() => onEdit(s)}>
                <PencilIcon /> Edit
              </Button>
              {s.causedBug ? (
                <Button variant="outline" disabled={busy} onClick={() => run(async () => onChanged(await api.setBug(s._id, { causedBug: false })))}>
                  <BugIcon /> Remove bug flag
                </Button>
              ) : (
                <Button
                  variant="outline"
                  disabled={!kept}
                  title={kept ? undefined : "Only accepted or edited suggestions can cause a bug"}
                  onClick={() => setMode("flag")}
                >
                  <BugIcon /> Flag as bug
                </Button>
              )}
              <Button variant="destructive" className="ml-auto" onClick={() => setMode("delete")}>
                <Trash2Icon /> Delete
              </Button>
            </SheetFooter>
    </>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="text-sm leading-relaxed whitespace-pre-wrap">{children}</div>
    </div>
  )
}
