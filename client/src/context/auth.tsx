import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

import { api, setUnauthorizedHandler, tokenStore, type User } from "@/lib/api"

interface AuthState {
  user: User | null
  /** True while the saved token is being checked on first load. */
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(() => !!tokenStore.get())

  const logout = useCallback(() => {
    tokenStore.set(null)
    setUser(null)
  }, [])

  // Any 401 from the API (expired token, deleted account) signs the user out.
  useEffect(() => setUnauthorizedHandler(logout), [logout])

  // On first load, turn a saved token back into a user, or drop it if the server rejects it.
  useEffect(() => {
    if (!tokenStore.get()) return
    api
      .me()
      .then((r) => setUser(r.user))
      .catch(() => tokenStore.set(null))
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const r = await api.login({ email, password })
    tokenStore.set(r.token)
    setUser(r.user)
  }, [])

  const register = useCallback(async (name: string, email: string, password: string) => {
    const r = await api.register({ name, email, password })
    tokenStore.set(r.token)
    setUser(r.user)
  }, [])

  const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>")
  return ctx
}
