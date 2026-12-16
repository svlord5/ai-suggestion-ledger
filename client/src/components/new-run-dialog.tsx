import { PlayIcon } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { api } from "@/lib/api"

export function NewRunDialog({
  gemini,
  hosted = false,
  disabled,
  onStarted,
}: {
  gemini: boolean
  hosted?: boolean
  disabled: boolean
  onStarted: () => void
}) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState(hosted ? "sim" : "video")
  const [url, setUrl] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [captioner, setCaptioner] = useState("blip")
  const [yolo, setYolo] = useState(true)
  const [seconds, setSeconds] = useState("60")
  const [error, setError] = useState("")

  async function start() {
    setError("")
    try {
      if (tab === "sim") {
        await api.runSim()
      } else {
        const form = new FormData()
        if (file) form.append("file", file)
        else form.append("url", url)
        form.append("captioner", captioner)
        form.append("yolo", String(yolo))
        form.append("seconds", seconds || "0")
        await api.runVideo(form)
      }
      setOpen(false)
      onStarted()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const canStart = tab === "sim" || (!hosted && (!!file || url.trim().length > 0))

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="h-9 rounded" disabled={disabled}>
          <PlayIcon /> New run
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New run</DialogTitle>
          <DialogDescription>Replaces the current results.</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="w-full">
            <TabsTrigger value="video">Video</TabsTrigger>
            <TabsTrigger value="sim">Simulated day</TabsTrigger>
          </TabsList>
          <TabsContent value="video" className="space-y-4 pt-2">
            {hosted && (
              <p className="rounded border-l-4 border-l-primary bg-muted px-3 py-2 text-xs">
                This is the hosted demo. Video processing needs the local vision models (BLIP and YOLO), so run it on
                your own machine with <code className="font-mono">drone-agent run --video …</code>. The simulated day works here.
              </p>
            )}
            <div className="space-y-2">
              <Label htmlFor="url">Link</Label>
              <Input
                id="url"
                placeholder="YouTube, .mp4, rtsp://… or a file path"
                value={url}
                disabled={!!file}
                onChange={(e) => setUrl(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="file">or upload</Label>
              <Input id="file" type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Captioner</Label>
                <Select value={captioner} onValueChange={setCaptioner}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="blip">BLIP (local)</SelectItem>
                    <SelectItem value="gemini" disabled={!gemini}>
                      Gemini{gemini ? "" : " (no key)"}
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="seconds">Max seconds</Label>
                <Input id="seconds" type="number" min={0} value={seconds} onChange={(e) => setSeconds(e.target.value)} />
              </div>
            </div>
            <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
              <div>
                <Label htmlFor="yolo">YOLO + tracking</Label>
                <p className="text-xs text-muted-foreground">Exact classes, colours and IDs</p>
              </div>
              <Switch id="yolo" checked={yolo} onCheckedChange={setYolo} />
            </div>
            {captioner === "gemini" && <p className="text-xs text-muted-foreground">Sampled frames are sent to Google's Gemini API.</p>}
          </TabsContent>
          <TabsContent value="sim" className="pt-2">
            <p className="text-sm text-muted-foreground">
              Replays one simulated day of patrols (43 frames). Runs offline in under a second.
            </p>
          </TabsContent>
        </Tabs>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button onClick={start} disabled={!canStart}>
            Start
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
