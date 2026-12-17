import { ChevronRightIcon } from "lucide-react"
import { useRef, useState, type FormEvent } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/context/auth"
import type { ApiError } from "@/lib/api"

/** Seeded demo login (`npm run seed` in server/). VITE_SHOW_DEMO=false hides the section. */
const DEMO = {
  show: import.meta.env.VITE_SHOW_DEMO !== "false",
  email: import.meta.env.VITE_DEMO_EMAIL || "demo@example.com",
  password: import.meta.env.VITE_DEMO_PASSWORD || "demo-password-123",
}

/** Sign in and create account on one page, switched by a link. */
export function AuthPage() {
  const { login, register } = useAuth()
  const [mode, setMode] = useState<"login" | "register">("login")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const isRegister = mode === "register"

  async function submit(e: FormEvent) {
    e.preventDefault()
    setErrors({})
    setError("")
    setBusy(true)
    try {
      if (isRegister) await register(name, email, password)
      else await login(email, password)
    } catch (err) {
      const apiErr = err as ApiError
      setErrors(apiErr.fields ?? {})
      setError(apiErr.code === "DUPLICATE" ? "An account with this email already exists." : apiErr.message)
    } finally {
      setBusy(false)
    }
  }

  function switchMode() {
    setMode(isRegister ? "login" : "register")
    setErrors({})
    setError("")
  }

  const submitButton = useRef<HTMLButtonElement>(null)

  /** Fills the form only; the user still clicks Sign in, which gets focus so Enter works. */
  function fillDemoAccount() {
    setEmail(DEMO.email)
    setPassword(DEMO.password)
    setErrors((prev) => {
      const next = { ...prev }
      delete next.email
      delete next.password
      return next
    })
    setError("")
    submitButton.current?.focus()
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      {/* relative: the demo section hangs below this block without adding to its height, so the card never shifts */}
      <div className="relative w-full max-w-sm">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded bg-primary font-mono text-xs font-medium text-primary-foreground">ASL</span>
          <div className="leading-tight">
            <p className="text-sm font-semibold">AI Suggestion Ledger</p>
            <p className="text-xs text-muted-foreground">Know which AI suggestions you can trust</p>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-4 rounded border bg-card p-6" noValidate>
          <h1 className="text-xl font-normal">{isRegister ? "Create an account" : "Sign in"}</h1>

          {isRegister && (
            <FormField id="name" label="Name" error={errors.name}>
              <Input id="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
            </FormField>
          )}
          <FormField id="email" label="Email" error={errors.email}>
            <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </FormField>
          <FormField id="password" label="Password" error={errors.password} hint={isRegister ? "At least 8 characters" : undefined}>
            <Input id="password" type="password" autoComplete={isRegister ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />
          </FormField>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <Button ref={submitButton} type="submit" className="h-9 w-full" disabled={busy}>
            {busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          {isRegister ? "Already have an account?" : "New here?"}{" "}
          <button type="button" onClick={switchMode} className="text-primary underline-offset-4 hover:underline">
            {isRegister ? "Sign in" : "Create an account"}
          </button>
        </p>

        {DEMO.show && !isRegister && (
          <div className="absolute inset-x-0 top-full mt-4">
            <DemoAccount onUse={fillDemoAccount} />
          </div>
        )}
      </div>
    </div>
  )
}

/** Collapsed by default; native <details> gives keyboard toggling (Enter/Space) for free. Sits outside the form, so nothing in it can submit. */
function DemoAccount({ onUse }: { onUse: () => void }) {
  return (
    <details className="group rounded border bg-card text-xs text-muted-foreground">
      <summary className="flex h-9 cursor-pointer list-none items-center gap-1.5 rounded px-3 outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/30 [&::-webkit-details-marker]:hidden">
        <ChevronRightIcon aria-hidden className="size-3.5 transition-transform group-open:rotate-90" />
        Demo account
      </summary>
      <div className="space-y-3 border-t px-3 py-3">
        <dl className="grid grid-cols-[4.5rem_1fr] gap-x-3 gap-y-1.5">
          <dt>Email</dt>
          <dd className="font-mono break-all text-foreground">{DEMO.email}</dd>
          <dt>Password</dt>
          <dd className="font-mono break-all text-foreground">{DEMO.password}</dd>
        </dl>
        <p>
          Run <code className="font-mono text-foreground">npm run seed</code> in <code className="font-mono text-foreground">server/</code> first.
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onUse}>
          Use demo account
        </Button>
      </div>
    </details>
  )
}

function FormField({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  )
}
