import { useState, type FormEvent } from "react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useAuth } from "@/context/auth"
import type { ApiError } from "@/lib/api"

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

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm">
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

          <Button type="submit" className="h-9 w-full" disabled={busy}>
            {busy ? "Please wait…" : isRegister ? "Create account" : "Sign in"}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-muted-foreground">
          {isRegister ? "Already have an account?" : "New here?"}{" "}
          <button type="button" onClick={switchMode} className="text-primary underline-offset-4 hover:underline">
            {isRegister ? "Sign in" : "Create an account"}
          </button>
        </p>
      </div>
    </div>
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
