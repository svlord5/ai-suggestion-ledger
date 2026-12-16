import { ArrowUpIcon, LoaderCircleIcon, RotateCcwIcon } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { Button } from "@/components/ui/button"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { api } from "@/lib/api"
import { cn } from "@/lib/utils"

const SUGGESTIONS = [
  "Summarize this run in one sentence",
  "Which alerts need action first?",
  "What objects were in the video?",
  "How many times did the blue Ford F150 enter?",
]

interface Turn {
  question: string
  answer?: string
  error?: boolean
  at: string
}

const now = () => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false })

/** Renders agent text: keeps line breaks and turns "- item" lines into a list. */
function Answer({ text }: { text: string }) {
  const blocks: (string | string[])[] = []
  for (const line of text.split("\n")) {
    const item = line.match(/^\s*[-•]\s+(.*)/)
    if (item) {
      const last = blocks[blocks.length - 1]
      if (Array.isArray(last)) last.push(item[1])
      else blocks.push([item[1]])
    } else if (line.trim()) blocks.push(line)
  }
  return (
    <div className="space-y-2 text-sm leading-relaxed">
      {blocks.map((b, i) =>
        Array.isArray(b) ? (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {b.map((x, j) => (
              <li key={j}>{x}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{b}</p>
        ),
      )}
    </div>
  )
}

type Engine = "gemini" | "offline"

function savedEngine(gemini: boolean): Engine {
  try {
    const v = localStorage.getItem("dsa.engine")
    if (v === "offline" || (v === "gemini" && gemini)) return v
  } catch {
    /* storage unavailable */
  }
  return gemini ? "gemini" : "offline"
}

export function Assistant({ resetKey, gemini }: { resetKey: number; gemini: boolean }) {
  const [engine, setEngine] = useState<Engine>(() => savedEngine(gemini))
  const [turns, setTurns] = useState<Turn[]>([])
  const [q, setQ] = useState("")
  const [busy, setBusy] = useState(false)
  const [agent, setAgent] = useState("")
  const end = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    setTurns([])
  }, [resetKey])
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end", behavior: "smooth" })
  }, [turns])

  async function send(text: string) {
    const question = text.trim()
    if (!question || busy) return
    setTurns((t) => [...t, { question, at: now() }])
    setQ("")
    setBusy(true)
    try {
      const r = await api.ask(question, engine)
      setAgent(r.agent)
      setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, answer: r.answer } : x)))
    } catch (e) {
      setTurns((t) => t.map((x, i) => (i === t.length - 1 ? { ...x, answer: (e as Error).message, error: true } : x)))
    } finally {
      setBusy(false)
      box.current?.focus()
    }
  }

  async function reset() {
    await api.resetAgent().catch(() => {})
    setTurns([])
    setQ("")
    box.current?.focus()
  }

  useEffect(() => {
    if (!gemini && engine === "gemini") setEngine("offline")
  }, [gemini, engine])

  function choose(e: Engine) {
    if (e === engine || busy) return
    setEngine(e)
    setTurns([])
    try {
      localStorage.setItem("dsa.engine", e)
    } catch {
      /* storage unavailable */
    }
  }

  const answeredBy = !agent ? "" : agent === "offline" ? "the offline agent" : agent.includes("Google") ? "Gemini" : agent.replace("langchain:", "")

  return (
    <div className="mx-auto flex h-[calc(100vh-13.5rem)] min-h-[460px] max-w-3xl flex-col overflow-hidden rounded border bg-card">
      {/* header */}
      <div className="flex h-12 shrink-0 items-center justify-between border-b px-5">
        <div className="flex items-center gap-3">
          <p className="text-sm font-semibold">Conversation</p>
          <div role="radiogroup" aria-label="Agent engine" className="inline-flex rounded border p-0.5 text-xs">
            {(["offline", "gemini"] as Engine[]).map((e) => {
              const off = e === "gemini" && !gemini
              const btn = (
                <button
                  key={e}
                  role="radio"
                  aria-checked={engine === e}
                  disabled={off || busy}
                  onClick={() => choose(e)}
                  className={cn(
                    "rounded-sm px-2.5 py-1 transition-colors disabled:cursor-not-allowed disabled:opacity-40",
                    engine === e ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {e === "offline" ? "Offline" : "Gemini"}
                </button>
              )
              return off ? (
                <Tooltip key={e}>
                  <TooltipTrigger asChild>
                    <span>{btn}</span>
                  </TooltipTrigger>
                  <TooltipContent>Add GOOGLE_API_KEY to .env to use Gemini</TooltipContent>
                </Tooltip>
              ) : (
                btn
              )
            })}
          </div>
        </div>
        <Button variant="ghost" size="sm" className="h-8 rounded text-muted-foreground" onClick={reset} disabled={busy || turns.length === 0}>
          <RotateCcwIcon /> New conversation
        </Button>
      </div>

      {/* thread */}
      <div className="flex-1 overflow-y-auto">
        {turns.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
            <p className="text-base font-semibold">Ask about this run</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              Answers come from the frame index: objects, alerts, times and entity history. Follow-up questions keep their context.
              {engine === "offline" ? " The offline agent runs on this computer and needs no API key." : " Gemini is used through LangChain; questions and index results are sent to Google."}
            </p>
            <div className="mt-6 grid w-full max-w-xl gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded border px-3 py-2.5 text-left text-sm hover:bg-muted">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ol className="divide-y">
            {turns.map((t, i) => (
              <li key={i} className="space-y-3 px-5 py-5">
                <div className="flex items-baseline justify-between gap-4">
                  <p className="text-sm font-semibold">{t.question}</p>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">{t.at}</span>
                </div>
                <div className={cn("border-l-2 pl-4", t.error ? "border-l-destructive text-destructive" : "border-l-primary/60")}>
                  {t.answer === undefined ? (
                    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                      <LoaderCircleIcon className="size-4 animate-spin" /> Searching the index…
                    </span>
                  ) : (
                    <Answer text={t.answer} />
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
        <div ref={end} />
      </div>

      {/* composer */}
      <form
        className="shrink-0 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault()
          send(q)
        }}
      >
        <div className="flex items-end gap-2 rounded border border-input bg-background px-3 py-2 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/30">
          <textarea
            ref={box}
            value={q}
            rows={1}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault()
                send(q)
              }
            }}
            placeholder="Ask a question, e.g. what happened between 22:00 and 05:00?"
            className="max-h-32 min-h-6 flex-1 resize-none bg-transparent py-1 text-sm outline-none placeholder:text-muted-foreground field-sizing-content"
          />
          <Button type="submit" size="icon" className="size-8 shrink-0 rounded" disabled={busy || !q.trim()} aria-label="Send">
            <ArrowUpIcon />
          </Button>
        </div>
        <p className="mt-2 px-1 text-xs text-muted-foreground">
          Enter to send, Shift+Enter for a new line{answeredBy ? ` · last answer by ${answeredBy}` : ""}
        </p>
      </form>
    </div>
  )
}
