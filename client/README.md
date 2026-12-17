# AI Suggestion Ledger: client

React 19 + Vite + TypeScript + Tailwind + shadcn/ui. See the root README for the full setup.

```bash
npm install
npm run dev        # http://localhost:5173; /api is proxied to the Express server on :5050
npm run build      # type-checks and writes dist/
```

- `src/App.tsx`: app shell (sidebar, header, hash-based views) and the auth gate
- `src/pages/`: Dashboard, Suggestions, Projects, sign-in
- `src/components/`: shared pieces (panels, tags, the suggestion dialog and detail sheet); `ui/` holds the shadcn primitives
- `src/lib/api.ts`: typed fetch client that attaches the JWT and turns error responses into `ApiError`
- `src/context/auth.tsx`: current user, sign in, sign out
