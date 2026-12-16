import { useEffect, useState } from "react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import {
  api,
  ApiError,
  DECISIONS,
  TASK_TYPES,
  TOOLS,
  VERIFICATION_METHODS,
  type Decision,
  type Project,
  type Suggestion,
  type SuggestionInput,
  type VerificationMethod,
} from "@/lib/api"
import { DECISION_LABEL, METHOD_LABEL, TASK_LABEL, TOOL_LABEL } from "@/lib/labels"
import { cn } from "@/lib/utils"

interface Form {
  project: string
  title: string
  tool: string
  taskType: string
  decision: Decision
  methods: VerificationMethod[]
  notes: string
  linesSuggested: string
  linesKept: string
  prompt: string
  summary: string
  filePath: string
}

function initialForm(s: Suggestion | null, projects: Project[], defaultProject?: string): Form {
  return {
    project: s?.project._id ?? defaultProject ?? projects[0]?._id ?? "",
    title: s?.title ?? "",
    tool: s?.tool ?? "CODE0",
    taskType: s?.taskType ?? "FEATURE",
    decision: s?.decision ?? "ACCEPTED",
    methods: s?.verification.methods ?? [],
    notes: s?.verification.notes ?? "",
    linesSuggested: s ? String(s.linesSuggested) : "",
    linesKept: s ? String(s.linesKept) : "",
    prompt: s?.prompt ?? "",
    summary: s?.summary ?? "",
    filePath: s?.filePath ?? "",
  }
}

/** The same checks the server makes, so most mistakes are caught before the request. The server still has the final say. */
function check(f: Form): Record<string, string> {
  const errors: Record<string, string> = {}
  const kept = f.decision !== "REJECTED"
  const suggested = Number(f.linesSuggested)
  const keptLines = Number(f.linesKept)

  if (!f.project) errors.project = "Pick a project"
  if (!f.title.trim()) errors.title = "Title is required"
  if (kept && f.methods.length === 0) errors["verification.methods"] = "Accepted or edited code needs at least one verification method"
  if (f.linesSuggested === "" || !Number.isInteger(suggested) || suggested < 0) errors.linesSuggested = "Whole number, 0 or more"
  if (kept && (f.linesKept === "" || !Number.isInteger(keptLines) || keptLines < 0)) errors.linesKept = "Whole number, 0 or more"
  else if (kept && keptLines > suggested) errors.linesKept = "Can't be more than lines suggested"
  return errors
}

export function SuggestionDialog({
  open,
  onOpenChange,
  suggestion,
  projects,
  defaultProject,
  onSaved,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Pass a suggestion to edit it; null to create a new one. */
  suggestion: Suggestion | null
  projects: Project[]
  defaultProject?: string
  onSaved: (s: Suggestion) => void
}) {
  const [form, setForm] = useState<Form>(() => initialForm(suggestion, projects, defaultProject))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState("")
  const [saving, setSaving] = useState(false)

  // Reset each time the dialog opens, so it never shows the previous suggestion's values.
  // Keyed on open and the suggestion id only: a background refetch of projects must not wipe what the user is typing.
  useEffect(() => {
    if (!open) return
    setForm(initialForm(suggestion, projects, defaultProject))
    setErrors({})
    setFormError("")
  }, [open, suggestion?._id])

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }))
  const rejected = form.decision === "REJECTED"

  function setDecision(d: Decision) {
    // A rejected suggestion keeps 0 lines; when switching back, start from "kept everything".
    setForm((f) => ({ ...f, decision: d, linesKept: d === "REJECTED" ? "0" : f.decision === "REJECTED" ? f.linesSuggested : f.linesKept }))
  }

  function toggleMethod(m: VerificationMethod) {
    setForm((f) => ({ ...f, methods: f.methods.includes(m) ? f.methods.filter((x) => x !== m) : [...f.methods, m] }))
  }

  async function save() {
    const found = check(form)
    setErrors(found)
    setFormError("")
    if (Object.keys(found).length) return

    const body: SuggestionInput = {
      project: form.project,
      title: form.title.trim(),
      tool: form.tool as SuggestionInput["tool"],
      taskType: form.taskType as SuggestionInput["taskType"],
      decision: form.decision,
      verification: { methods: form.methods, notes: form.notes.trim() },
      linesSuggested: Number(form.linesSuggested),
      linesKept: rejected ? 0 : Number(form.linesKept),
      prompt: form.prompt.trim(),
      summary: form.summary.trim(),
      filePath: form.filePath.trim(),
    }

    setSaving(true)
    try {
      const saved = suggestion ? await api.updateSuggestion(suggestion._id, body) : await api.createSuggestion(body)
      onSaved(saved)
      onOpenChange(false)
    } catch (e) {
      const err = e as ApiError
      setErrors(err.fields ?? {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{suggestion ? "Edit suggestion" : "Log a suggestion"}</DialogTitle>
          <DialogDescription>What the AI suggested, what you did with it, and how you checked it.</DialogDescription>
        </DialogHeader>

        {projects.length === 0 ? (
          <p className="rounded border-l-4 border-l-primary bg-muted px-3 py-2 text-sm">Create a project first, on the Projects page.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" id="title" error={errors.title} className="sm:col-span-2">
              <Input id="title" value={form.title} maxLength={140} placeholder="e.g. Add pagination to the list endpoint" onChange={(e) => set("title", e.target.value)} />
            </Field>

            <Field label="Project" error={errors.project}>
              <Select value={form.project} onValueChange={(v) => set("project", v)}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Pick a project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((p) => (
                    <SelectItem key={p._id} value={p._id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <div className="grid grid-cols-2 gap-4">
              <Field label="Tool" error={errors.tool}>
                <Select value={form.tool} onValueChange={(v) => set("tool", v)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TOOLS.map((t) => (
                      <SelectItem key={t} value={t}>
                        {TOOL_LABEL[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Task" error={errors.taskType}>
                <Select value={form.taskType} onValueChange={(v) => set("taskType", v)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>
                        {TASK_LABEL[t]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            </div>

            <Field label="Decision" error={errors.decision} className="sm:col-span-2">
              <div className="grid grid-cols-3 gap-px overflow-hidden rounded border bg-border" role="radiogroup" aria-label="Decision">
                {DECISIONS.map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={form.decision === d}
                    onClick={() => setDecision(d)}
                    className={cn("h-9 bg-card text-sm hover:bg-muted", form.decision === d && "bg-[var(--selected)] font-medium")}
                  >
                    {DECISION_LABEL[d]}
                  </button>
                ))}
              </div>
            </Field>

            <Field
              label={rejected ? "Verification (optional)" : "How did you verify it?"}
              error={errors["verification.methods"]}
              className="sm:col-span-2"
            >
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {VERIFICATION_METHODS.map((m) => (
                  <label key={m} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={form.methods.includes(m)} onChange={() => toggleMethod(m)} />
                    {METHOD_LABEL[m]}
                  </label>
                ))}
              </div>
            </Field>

            <Field label="Lines suggested" id="ls" error={errors.linesSuggested}>
              <Input id="ls" type="number" min={0} step={1} inputMode="numeric" value={form.linesSuggested} onChange={(e) => set("linesSuggested", e.target.value)} />
            </Field>
            <Field label="Lines kept" id="lk" error={errors.linesKept} hint={rejected ? "A rejected suggestion keeps 0 lines" : undefined}>
              <Input id="lk" type="number" min={0} step={1} inputMode="numeric" disabled={rejected} value={rejected ? "0" : form.linesKept} onChange={(e) => set("linesKept", e.target.value)} />
            </Field>

            <Field label="Prompt (what you asked)" id="prompt" error={errors.prompt} className="sm:col-span-2">
              <Textarea id="prompt" rows={2} value={form.prompt} onChange={(e) => set("prompt", e.target.value)} />
            </Field>
            <Field label="Summary (what it suggested)" id="summary" error={errors.summary} className="sm:col-span-2">
              <Textarea id="summary" rows={2} value={form.summary} onChange={(e) => set("summary", e.target.value)} />
            </Field>
            <Field label="Verification notes" id="notes" error={errors["verification.notes"]}>
              <Input id="notes" value={form.notes} placeholder="e.g. 14 tests pass" onChange={(e) => set("notes", e.target.value)} />
            </Field>
            <Field label="File" id="file" error={errors.filePath}>
              <Input id="file" value={form.filePath} placeholder="src/services/stats.service.js" className="font-mono text-xs" onChange={(e) => set("filePath", e.target.value)} />
            </Field>
          </div>
        )}

        {formError && <p className="text-sm text-destructive">{formError}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || projects.length === 0}>
            {saving ? "Saving…" : suggestion ? "Save changes" : "Log suggestion"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, id, error, hint, className, children }: { label: string; id?: string; error?: string; hint?: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("space-y-2", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}
