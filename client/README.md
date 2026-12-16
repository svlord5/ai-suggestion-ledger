# Dashboard front end

The React + shadcn/ui front end for `drone-agent serve`. The built copy in `dist/` is committed, so
running the dashboard needs no Node. You only need this folder to change the UI.

```bash
npm install
npm run dev        # http://localhost:5173, API calls go to the Python server on :8000
npm run build      # writes dist/, which drone-agent serve picks up on the next page load
```

Pages live in `src/App.tsx` and `src/components/`; the shadcn components are in
`src/components/ui/`. Design tokens (IBM Plex, one blue accent, 4 px corners) are in `src/index.css`.
