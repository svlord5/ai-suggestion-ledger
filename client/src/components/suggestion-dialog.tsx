import { useState } from "react"

import { FormField } from "@/components/form-field"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { api, ApiError, DECISIONS, TASK_TYPES, TOOLS, VERIFICATION_METHODS, type Project, type Suggestion } from "@/lib/api"
import { DECISION_LABEL, METHOD_LABEL, TASK_LABEL, TOOL_LABEL } from "@/lib/labels"
import { initialForm, toggleMethod, toInput, validateForm, withDecision, type FieldErrors, type SuggestionForm } from "@/lib/suggestion-form"
import { cn } from "@/lib/utils"

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Pass a suggestion to edit it; null to create a new one. */
  suggestion: Suggestion | null
  projects: Project[]
  defaultProject?: string
  onSaved: (s: Suggestion) => void
}

/**
 * The form only mounts while the dialog is open, keyed by the suggestion, so every open starts from
 * fresh state. No effect is needed to reset it, and a background refetch can't wipe what's being typed.
 */
export function SuggestionDialog({ open, onOpenChange, suggestion, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        {open && <SuggestionFormBody key={suggestion?._id ?? "new"} suggestion={suggestion} onClose={() => onOpenChange(false)} {...rest} />}
      </DialogContent>
    </Dialog>
  )
}

function SuggestionFormBody({
  suggestion,
  projects,
  defaultProject,
  onSaved,
  onClose,
}: Omit<Props, "open" | "onOpenChange"> & { onClose: () => void }) {
  const [form, setForm] = useState<SuggestionForm>(() => initialForm(suggestion, projects, defaultProject))
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState("")
  const [saving, setSaving] = useState(false)

  const set = <K extends keyof SuggestionForm>(key: K, value: SuggestionForm[K]) => setForm((f) => ({ ...f, [key]: value }))
  const rejected = form.decision === "REJECTED"

  async function save() {
    const found = validateForm(form)
    setErrors(found)
    setFormError("")
    if (Object.keys(found).length) return

    setSaving(true)
    try {
      const body = toInput(form)
      const saved = suggestion ? await api.updateSuggestion(suggestion._id, body) : await api.createSuggestion(body)
      onSaved(saved)
      onClose()
    } catch (e) {
      const err = e as ApiError
      setErrors(err.fields ?? {})
      setFormError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{suggestion ? "Edit suggestion" : "Log a suggestion"}</DialogTitle>
        <DialogDescription>What the AI suggested, what you did with it, and how you checked it.</DialogDescription>
      </DialogHeader>

      {projects.length === 0 ? (
        <p className="rounded border-l-4 border-l-primary bg-muted px-3 py-2 text-sm">Create a project first, on the Projects page.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Title" id="title" error={errors.title} className="sm:col-span-2">
            <Input id="title" value={form.title} maxLength={140} placeholder="e.g. Add pagination to the list endpoint" onChange={(e) => set("title", e.target.value)} />
          </FormField>

          <FormField label="Project" error={errors.project}>
            <ChoiceSelect label="Project" value={form.project} onChange={(v) => set("project", v)} options={projects.map((p) => [p._id, p.name])} />
          </FormField>

          <div className="grid grid-cols-2 gap-4">
            <FormField label="Tool" error={errors.tool}>
              <ChoiceSelect label="Tool" value={form.tool} onChange={(v) => set("tool", v as SuggestionForm["tool"])} options={TOOLS.map((t) => [t, TOOL_LABEL[t]])} />
            </FormField>
            <FormField label="Task" error={errors.taskType}>
              <ChoiceSelect label="Task" value={form.taskType} onChange={(v) => set("taskType", v as SuggestionForm["taskType"])} options={TASK_TYPES.map((t) => [t, TASK_LABEL[t]])} />
            </FormField>
          </div>

          <FormField label="Decision" error={errors.decision} className="sm:col-span-2">
            <div className="grid grid-cols-3 gap-px overflow-hidden rounded border bg-border" role="radiogroup" aria-label="Decision">
              {DECISIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={form.decision === d}
                  onClick={() => setForm((f) => withDecision(f, d))}
                  className={cn("h-9 bg-card text-sm hover:bg-muted", form.decision === d && "bg-[var(--selected)] font-medium")}
                >
                  {DECISION_LABEL[d]}
                </button>
              ))}
            </div>
          </FormField>

          <FormField label={rejected ? "Verification (optional)" : "How did you verify it?"} error={errors["verification.methods"]} className="sm:col-span-2">
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {VERIFICATION_METHODS.map((m) => (
                <label key={m} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={form.methods.includes(m)} onChange={() => setForm((f) => toggleMethod(f, m))} />
                  {METHOD_LABEL[m]}
                </label>
              ))}
            </div>
          </FormField>

          <FormField label="Lines suggested" id="ls" error={errors.linesSuggested}>
            <Input id="ls" type="number" min={0} step={1} inputMode="numeric" value={form.linesSuggested} onChange={(e) => set("linesSuggested", e.target.value)} />
          </FormField>
          <FormField label="Lines kept" id="lk" error={errors.linesKept} hint={rejected ? "A rejected suggestion keeps 0 lines" : undefined}>
            <Input id="lk" type="number" min={0} step={1} inputMode="numeric" disabled={rejected} value={rejected ? "0" : form.linesKept} onChange={(e) => set("linesKept", e.target.value)} />
          </FormField>

          <FormField label="Prompt (what you asked)" id="prompt" error={errors.prompt} className="sm:col-span-2">
            <Textarea id="prompt" rows={2} value={form.prompt} onChange={(e) => set("prompt", e.target.value)} />
          </FormField>
          <FormField label="Summary (what it suggested)" id="summary" error={errors.summary} className="sm:col-span-2">
            <Textarea id="summary" rows={2} value={form.summary} onChange={(e) => set("summary", e.target.value)} />
          </FormField>
          <FormField label="Verification notes" id="notes" error={errors["verification.notes"]}>
            <Input id="notes" value={form.notes} placeholder="e.g. 14 tests pass" onChange={(e) => set("notes", e.target.value)} />
          </FormField>
          <FormField label="File" id="file" error={errors.filePath}>
            <Input id="file" value={form.filePath} placeholder="src/services/stats.service.js" className="font-mono text-xs" onChange={(e) => set("filePath", e.target.value)} />
          </FormField>
        </div>
      )}

      {formError && (
        <p className="text-sm text-destructive" role="alert">
          {formError}
        </p>
      )}
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} disabled={saving || projects.length === 0}>
          {saving ? "Saving…" : suggestion ? "Save changes" : "Log suggestion"}
        </Button>
      </DialogFooter>
    </>
  )
}

function ChoiceSelect({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="w-full" aria-label={label}>
        <SelectValue placeholder={`Pick a ${label.toLowerCase()}`} />
      </SelectTrigger>
      <SelectContent>
        {options.map(([v, l]) => (
          <SelectItem key={v} value={v}>
            {l}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
