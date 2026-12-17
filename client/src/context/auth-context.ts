import { createContext } from "react"

import type { User } from "@/lib/api"

export interface AuthState {
  user: User | null
  /** True while the saved token is being checked on first load. */
  loading: boolean
  login: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthState | null>(null)
