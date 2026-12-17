/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "false" hides the demo account section on the sign-in page. Anything else (or unset) shows it. */
  readonly VITE_SHOW_DEMO?: string
  readonly VITE_DEMO_EMAIL?: string
  readonly VITE_DEMO_PASSWORD?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
