import { ExternalLinkIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { useState } from "react"

import { Empty, Panel } from "@/components/panel"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { api, type ApiError, type Project } from "@/lib/api"
import { day } from "@/lib/time"

export function ProjectsPage({ projects, onChanged }: { projects: Project[] | null; onChanged: () => void }) {
  const [editing, setEditing] = useState<Project | "new" | null>(null)
  const [deleting, setDeleting] = useState<Project | null>(null)

  return (
    <>
      <Panel
        title="Projects"
        meta="Group suggestions by the codebase they were made for"
        action={
          <Button size="sm" onClick={() => setEditing("new")}>
            <PlusIcon /> New project
          </Button>
        }
      >
        {!projects ? null : projects.length === 0 ? (
          <Empty>No projects yet. Create one, then start logging suggestions in it.</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Project</TableHead>
                <TableHead className="w-28 text-right">Suggestions</TableHead>
                <TableHead className="hidden w-32 md:table-cell">Created</TableHead>
                <TableHead className="w-24 pr-4" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {projects.map((p) => (
                <TableRow key={p._id}>
                  <TableCell className="pl-4">
                    <span className="flex items-center gap-1.5 font-medium">
                      {p.name}
                      {p.repoUrl && (
                        <a href={p.repoUrl} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground" aria-label="Open repository">
                          <ExternalLinkIcon className="size-3.5" />
                        </a>
                      )}
                    </span>
                    {p.description && <span className="block max-w-xl truncate text-xs text-muted-foreground">{p.description}</span>}
                  </TableCell>
                  <TableCell className="text-right font-mono">{p.suggestionCount ?? 0}</TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">{day(p.createdAt)}</TableCell>
                  <TableCell className="pr-4 text-right">
                    <Button variant="ghost" size="icon-sm" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}>
                      <PencilIcon />
                    </Button>
                    <Button variant="ghost" size="icon-sm" aria-label={`Delete ${p.name}`} onClick={() => setDeleting(p)}>
                      <Trash2Icon />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <ProjectDialog project={editing} onClose={() => setEditing(null)} onSaved={onChanged} />
      <DeleteProjectDialog project={deleting} onClose={() => setDeleting(null)} onDeleted={onChanged} />
    </>
  )
}

function ProjectDialog({ project, onClose, onSaved }: { project: Project | "new" | null; onClose: () => void; onSaved: () => void }) {
  const existing = project && project !== "new" ? project : null
  return (
    <Dialog open={!!project} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        {/* Keyed so the form state resets for each project opened. */}
        {project && <ProjectForm key={existing?._id ?? "new"} existing={existing} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  )
}

function ProjectForm({ existing, onClose, onSaved }: { existing: Project | null; onClose: () => void; onSaved: () => void }) {
  const [name, setName] = useState(existing?.name ?? "")
  const [description, setDescription] = useState(existing?.description ?? "")
  const [repoUrl, setRepoUrl] = useState(existing?.repoUrl ?? "")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function save() {
    if (!name.trim()) return setErrors({ name: "Name is required" })
    setBusy(true)
    setErrors({})
    setError("")
    const body = { name: name.trim(), description: description.trim(), repoUrl: repoUrl.trim() }
    try {
      if (existing) await api.updateProject(existing._id, body)
      else await api.createProject(body)
      onSaved()
      onClose()
    } catch (e) {
      const err = e as ApiError
      setErrors(err.code === "DUPLICATE" ? { name: "You already have a project with this name" } : (err.fields ?? {}))
      if (err.code !== "DUPLICATE") setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{existing ? "Edit project" : "New project"}</DialogTitle>
        <DialogDescription>Names must be unique among your projects.</DialogDescription>
      </DialogHeader>
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="pname">Name</Label>
          <Input id="pname" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
          {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="pdesc">Description</Label>
          <Textarea id="pdesc" rows={2} value={description} maxLength={1000} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="prepo">Repository URL</Label>
          <Input id="prepo" value={repoUrl} placeholder="https://github.com/you/repo" onChange={(e) => setRepoUrl(e.target.value)} />
          {errors.repoUrl && <p className="text-xs text-destructive">{errors.repoUrl}</p>}
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} disabled={busy}>
          {existing ? "Save" : "Create project"}
        </Button>
      </DialogFooter>
    </>
  )
}

function DeleteProjectDialog({ project, onClose, onDeleted }: { project: Project | null; onClose: () => void; onDeleted: () => void }) {
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  async function confirm() {
    if (!project) return
    setBusy(true)
    setError("")
    try {
      await api.deleteProject(project._id)
      onDeleted()
      onClose()
    } catch (e) {
      setError((e as ApiError).message)
    } finally {
      setBusy(false)
    }
  }

  const count = project?.suggestionCount ?? 0
  return (
    <Dialog open={!!project} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Delete {project?.name}?</DialogTitle>
          <DialogDescription>
            This also deletes its {count} {count === 1 ? "suggestion" : "suggestions"}. It can't be undone.
          </DialogDescription>
        </DialogHeader>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={confirm} disabled={busy}>
            Delete project
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
