# AI Suggestion Ledger

**Live demo:** https://ledger.surajv5.in (demo account: `demo@example.com` / `demo-password-123`)
 
> Track every AI coding suggestion you get, how you verified it, and whether it later caused a bug, so you know which tools and tasks you can trust AI with.
 
---
 
## 1. Project description
 
**Problem.** Developers use AI coding assistants every day, but there is no record of how often their suggestions are accepted, how much they get edited, how they were verified, or which ones caused bugs later. So a developer or team can't say which tools, or which kinds of task, the AI is actually reliable for.
 
**Solution.** AI Suggestion Ledger is a MERN app where developers log AI suggestions per project, record the decision (accepted, edited or rejected) and how they verified it, flag suggestions that later caused a bug, and see acceptance, edit and bug rates per tool and per task type.
 
**Core rule.** An accepted or edited suggestion must have at least one verification method (tests, manual testing, code review, docs). The app does not let you record unverified AI code.
 
---
 
## 2. Features
 
- **Auth:** register and login with JWT; passwords hashed with bcrypt
- **Projects:** create, rename and delete your own projects
- **Log suggestions:** tool, task type, prompt, summary, file, decision, verification methods, lines suggested and kept
- **Bug flagging:** mark an accepted or edited suggestion as having caused a bug, with notes
- **Search and filters:** by project, tool, task type, decision, bug status, and free text; paginated
- **Dashboard:** acceptance, edit and rejection rates; bug rate and share verified by tests, per tool and per task type; weekly trend; recently flagged bugs; scope to one project
- **Validation and errors:** server-side validation on every write, consistent JSON error responses, clear messages in the UI
 
### User workflows

![User flow: sign in, create a project, log a suggestion, decision, saved, find it, open details, flag as bug, dashboard](docs/screenshots/user-flow.png)

<sub>Diagram source: [`docs/user-flow.svg`](docs/user-flow.svg)</sub>

1. **Get started.** Create an account (or use the demo account after seeding), then create a project for the codebase you're working on.
2. **Log a suggestion.** After an AI tool suggests something, click *Log suggestion*: pick the tool and task type, say whether you accepted, edited or rejected it, tick how you verified it, and enter lines suggested and kept. Accepted or edited code can't be saved without a verification method.
3. **Flag a bug later.** If kept code turns out to be wrong, open the suggestion from the list and click *Flag as bug*, with a note on what broke. Rejected suggestions can't be flagged, and a flagged one can't be changed to rejected until the flag is removed.
4. **Review and learn.** On the dashboard, compare acceptance, edit and bug rates per tool and per task type, see the weekly trend and the latest bugs, and narrow it to one project.
5. **Find something.** On *Suggestions*, search by text and filter by project, tool, task, decision or bug status, then page through the results.

---
 
## 3. Tech stack
 
| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS, shadcn/ui, Recharts |
| Backend | Node.js 20+, Express 5 |
| Database | MongoDB Atlas, Mongoose |
| Auth | JSON Web Tokens, bcryptjs |
| Validation | express-validator (requests) + Mongoose `pre("validate")` rules (cross-field) |
| Testing | Server: Jest, Supertest, mongodb-memory-server · Client: Vitest, React Testing Library, jsdom |
| AI tooling | Code0 VS Code extension |
 
---
 
## 4. Architecture
 
![Architecture: React client calls the Express API through /api; middleware, controllers, services and Mongoose models talk to MongoDB; errors return in one JSON shape](docs/screenshots/architecture.png)

<sub>Diagram source: [`docs/architecture.svg`](docs/architecture.svg)</sub>

### Folder structure
 
```
server/
  src/
    app.js              Express app (imported by tests)
    server.js           starts the server, connects to DB
    config/db.js
    models/             User, Project, Suggestion
    routes/             auth, projects, suggestions, stats
    controllers/
    services/           auth, project, suggestion, stats (business rules and aggregation live here)
    middleware/         auth.js, validate.js, error.js
    validators/
  tests/
client/
  src/
    App.tsx             auth gate and app shell; pages are lazy-loaded
    lib/
      api.ts            typed fetch client: attaches the JWT, turns errors into ApiError
      suggestion-form.ts  form state and rules for the suggestion dialog (plain functions, unit-tested)
      navigation.ts, labels.ts, time.ts
    hooks/              useAuth, useLedgerData (fetching, with stale responses ignored)
    context/            AuthProvider
    components/         sidebar, panels, tags, form field, suggestion dialog and detail panel; ui/ = shadcn primitives
    pages/              sign-in, dashboard, suggestions, projects
    *.test.ts(x)        tests sit next to the code they test
```

Controllers only read the request and call a service, so the same rules apply however a route is reached. On the client, components get their data through props or hooks, and the form rules live in plain functions that are tested without rendering anything.
 
### Data model
 
- **User:** name, email (unique), passwordHash
- **Project:** name, description, repoUrl, owner → User
- **Suggestion:** project, owner, tool, taskType, title, prompt, summary, filePath, decision, verification `{ methods[], notes }`, linesSuggested, linesKept, causedBug, bugNotes, bugFlaggedAt, timestamps
 
### Business rules
 
| Rule | Response |
|---|---|
| ACCEPTED or EDITED with no verification method | 400 |
| `linesKept` > `linesSuggested` | 400 |
| REJECTED with `linesKept` ≠ 0 | 400 |
| Flagging a REJECTED suggestion as a bug | 409 `BUG_ON_REJECTED` |
| Changing a flagged suggestion to REJECTED | 409 `UNFLAG_FIRST` |
| Duplicate email, or duplicate project name for the same user | 409 `DUPLICATE` |
| Reading or changing another user's data | 404 |
| Missing or invalid token | 401 |
 
### API
 
| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Get JWT |
| GET | `/api/auth/me` | Current user |
| GET / POST | `/api/projects` | List / create projects |
| PATCH / DELETE | `/api/projects/:id` | Update / delete project |
| GET | `/api/suggestions` | List with filters and pagination |
| POST | `/api/suggestions` | Log a suggestion |
| GET / PATCH / DELETE | `/api/suggestions/:id` | Read / update / delete |
| PATCH | `/api/suggestions/:id/bug` | Flag or unflag as bug |
| GET | `/api/stats` | Dashboard aggregates |
 
---
 
## 5. Setup
 
**Prerequisites:** Node.js 20+, a MongoDB Atlas cluster (or local MongoDB). Tests need no database: they start an in-memory MongoDB.
 
```bash
git clone https://github.com/svlord5/ai-suggestion-ledger.git
cd ai-suggestion-ledger
 
# backend
cd server
cp .env.example .env      # fill in MONGODB_URI and JWT_SECRET
npm install
 
# frontend
cd ../client
npm install
```
 
## 6. Running the app
 
```bash
# terminal 1
cd server && npm run dev          # http://localhost:5050
 
# terminal 2
cd client && npm run dev          # http://localhost:5173
 
# optional: demo data
cd server && npm run seed
 
# tests
cd server && npm test             # API: 47 tests, in-memory MongoDB
cd client && npm test             # UI: 56 tests, jsdom
```
 
Demo login (after seeding): `demo@example.com` / `demo-password-123`

> **Why port 5050, not 5000?** On macOS 12 and later, the AirPlay Receiver (Control Center → AirPlay Receiver, process "AirTunes") listens on port 5000. If the API is set to 5000, the client's requests reach AirPlay instead of Express and sign-in fails with `403 Forbidden`. The API therefore runs on **5050**: `curl -i http://127.0.0.1:5050/api/health` should return `{"ok":true}`.
>
> If your `server/.env` was copied from an older `.env.example` and still says `PORT=5000`, change it to `PORT=5050`. To use a different port, change both `PORT` in `server/.env` and the `/api` proxy target in `client/vite.config.ts`.
 
---
 
### Deploying to Vercel

The repo deploys as **one Vercel project** using [Services](https://vercel.com/docs/services) (`vercel.json` at the root):

- `client/` is built with Vite and served as static files
- `server/` runs as a Vercel Function. Its entry is `server/src/index.js`, which opens the MongoDB connection on the first request and reuses it.
- `/api/*` goes to the API and everything else to the client, so the app and API share one domain (no CORS setup needed)

Steps:
1. In MongoDB Atlas, under **Network Access**, allow `0.0.0.0/0`. Vercel functions don't have fixed IP addresses.
2. On Vercel, import the GitHub repo. It picks up the services from `vercel.json`.
3. Add environment variables: `MONGODB_URI` and `JWT_SECRET` (required), and optionally `JWT_EXPIRES_IN`.
4. Deploy, then check `https://ledger.surajv5.in/api/health` returns `{"ok":true}`.
5. To get the demo account, run `npm run seed` locally with `MONGODB_URI` pointing at the same Atlas database.

---

## 7. Screenshots

Seeded with `npm run seed` and signed in as the demo account.

**Dashboard:** acceptance, edit and bug rates, weekly trend, recently flagged bugs, and per-tool breakdown.
![Dashboard](docs/screenshots/dashboard.png)

**Suggestions:** search and filters (here, Tool = Code0), decision tags and the "Caused bug" tag.
![Suggestions list](docs/screenshots/suggestions.png)

| Suggestion detail (flagged as a bug) | Flagging a bug |
|---|---|
| ![Suggestion detail](docs/screenshots/detail.png) | ![Flag as bug](docs/screenshots/flag-bug.png) |

**Log a suggestion:** tool, task, decision, how it was verified, and lines suggested and kept.
![Log a suggestion](docs/screenshots/log.png)

| Sign in, with the demo account | Validation errors |
|---|---|
| ![Sign in](docs/screenshots/login.png) | ![Sign-in validation](docs/screenshots/login-errors.png) |

**Projects:** with suggestion counts per project.
![Projects](docs/screenshots/projects.png)

**Tests:** 47 API tests and 56 UI tests passing.

| Server | Client |
|---|---|
| ![Server tests](docs/screenshots/tests-server.png) | ![Client tests](docs/screenshots/tests-client.png) |

---

## 8. AI development experience (Code0)

I used Code0 inside VS Code for the whole project, mostly in plan mode: I describe the task, it reads the repo and writes a plan, I review and approve it, and only then does it change code and run the checks it listed. That review step was the most useful part for me. Several times I changed its plan before approving it, for example adding missing tools to its enum, choosing the 409 behaviour, cutting date filters from the stats endpoint, and asking for extra auth tests.

Where it helped most was reading code I hadn't fully understood yet: my reused UI, and the first version of the backend. Its review found two real bugs that my tests didn't catch, and in both cases it wrote a test that failed before the fix. It was also careful about not claiming success. When it ended up on the wrong branch, it said "No tests found" wasn't a pass and stopped. When one of its own tests passed for the wrong reason, it found that by temporarily removing the code the test was meant to protect.

I also used Claude Code. It generated the first full version of the routes, services, tests and React pages (commits `b7b212c` and `29eb597`). Code0 then planned the structure and built batch 1 (before that), and afterwards ran, reviewed, fixed and extended that code. Claude Code also did the later clean-up (moving auth logic into a service, splitting the largest React files, fixing lint warnings, lazy-loading pages) and wrote the frontend tests. Everything listed below was done with Code0.

## 9. Code0 tasks

### Task 1: Planning the architecture from my reused UI
- **What I asked:** analyse the existing React client I was reusing (from an earlier project of mine), tell me which components fit a dashboard, a table with a detail panel and a create dialog, and propose the server structure, Mongoose schemas, API routes and edge cases.
- **How it helped:** it mapped each old component to a screen in this app and pointed out problems in the reused code: an error parser written for a different backend's error format, and a time helper that would label UTC times as IST. It also proposed the schema with cross-field validation and a list of edge cases (partial PATCH skipping validation, string owner ids returning empty stats, operator injection in query strings).
- **What I verified myself:** checked its file and line references in the client code; added `CLAUDE_CODE` and `ANTIGRAVITY` to its tool enum; decided that rejecting a flagged suggestion should return 409; cut stats date filters to keep the scope realistic.
- **Outcome:** the folder structure, schemas and business rules this app uses. Full answer in [`docs/code0-log.md`](docs/code0-log.md).

### Task 2: Server setup, error handling and models (batch 1)
- **What I asked:** build only the base: config with fail-fast env checks, one JSON error format, the Express app, and the User, Project and Suggestion models with the cross-field rules. No routes yet.
- **How it helped:** it built the batch and checked 22 model rule cases (verification required, lines kept ≤ suggested, rejected keeps 0 lines, bug flag only on kept suggestions, and so on) plus the error handler's responses. It adapted to the newer library versions it installed (Mongoose 9 hooks without `next`, dotenv 18's banner).
- **What I verified myself:** connected it to my MongoDB Atlas cluster and saw it start; read the models and error handler; checked that `server/.env` wasn't committed.
- **Outcome:** commit `b8c70e0`, the base the rest of the app is built on.

### Task 3: Running the tests and reviewing the services
- **What I asked:** run the existing test suite for the first time, explain any failure before fixing it, and review the suggestion and stats services for bugs the tests miss. After seeing its plan I also asked for four more auth tests and a fix to a wrong date in a test.
- **How it helped:** the first run passed 39 of 39. The review then found two real bugs:
  - **Paging repeated and skipped rows** when sort values tied. Its new test returned 7 items but only 4 unique ones before the fix. Fixed by adding `_id` as a tie-breaker to every sort.
  - **A simultaneous "reject" and "flag as bug" could save a rejected suggestion as a bug**, breaking the app's main rule, and the conflict came back as a 500. Fixed with Mongoose's optimistic concurrency and a 409 response.

  For the auth tests, it noticed that its first HS512 token test passed for the wrong reason (the token pointed to a user that didn't exist). It found this by temporarily removing the HS256 pin, then rewrote the test so it only passes because the algorithm is pinned.
- **What I verified myself:** reviewed and extended the plan before approving it; confirmed in git that it had first run on an old branch (only batch 1, so "No tests found") before switching it to the right one; ran `npm test` on my machine: 47 of 47 passing.
- **Outcome:** commits `1e917fd` to `d8be6b2`. More detail in [`docs/code-log1.md`](docs/code-log1.md).

### Task 4: Debugging a "403 Forbidden" on sign-in
- **What I asked:** sign-in showed "403 Forbidden", which didn't match my API's JSON error format. I asked it to move the API off port 5000 and document why.
- **How it helped:** the cause was macOS's AirPlay Receiver, which listens on port 5000 and answered the requests instead of Express. It found every place where 5000 meant the API port (server default, `.env.example`, Vite proxy, the client's network error message, both READMEs) and left alone the two 5000s that weren't ports.
- **What I verified myself:** updated my own `server/.env` (it doesn't touch that file), restarted both servers and signed in with the demo account.
- **Outcome:** the API runs on 5050, and the README explains the conflict (commit `93ca480`).

### Task 5: Chart labels unreadable in dark mode
- **What I asked:** make the weekly chart's axis labels readable in dark mode.
- **How it helped:** instead of just changing a colour, it found the root cause: in recharts 3.8 the tick labels moved into a different SVG group, so the existing CSS rule no longer matched them and they fell back to a fixed grey. It put the theme class on the labels directly.
- **What I verified myself:** checked the chart in dark and light mode.
- **Outcome:** commit `bc70799`.

Smaller task: the collapsible "Demo account" box on the sign-in page (commit `39cbe06`). I checked it by hand: collapsed by default, "Use demo account" fills the fields without signing in, hidden on Create account.

### Code0 in use

| Task list and a finished task's report | A plan waiting for approval, with the commands it may run |
|---|---|
| ![Code0 tasks](docs/screenshots/code0-tasks.png) | ![Code0 plan](docs/screenshots/code0-plan.png) |

![Code0 port fix report](docs/screenshots/code0-port-fix.png)

The port-5050 fix report (Task 4): what it changed, what it checked (47 of 47 server tests, client build), and the steps it left for me to check by hand.

### Feedback on Code0

From using it on this project:

- **Good:** plan first, with an approval step and the exact commands it's allowed to run. Reports that separate what it checked from what I still need to check. It never treated "No tests found" as a pass.
- **"Run all" used the wrong branch.** A plan targeting `feat/backend-api` was built on an old branch from a cancelled plan, which had been reset to `master`. It noticed and stopped, but it should have used the branch the plan named.
- **Cancelled work comes back.** I couldn't find a way to close the old, already-approved plan in the panel, and it reappeared after later tasks.
- **Stale branch name.** The chat header kept showing the old branch after the plan changed, and later tasks kept being built on that branch name.

---

## Testing

**103 tests, all passing:** 47 for the API and 56 for the UI.

### API (`cd server && npm test`)

The tests run against an in-memory MongoDB, so no database setup is needed. Files: `tests/auth.test.js`, `tests/suggestions.test.js`, `tests/stats.test.js`.

| Test | Expected |
|---|---|
| Register, then login | 201 / 200 with token |
| Login with wrong password vs unknown email | Same 401 body (no account enumeration) |
| `{"$ne": ""}` as the login email | 400, no token |
| Stored password | A bcrypt hash, never the password |
| `/me` with no, malformed, wrong-secret, expired or `alg: none` token | 401 |
| HS512 token signed with the right secret | 401 (algorithm pinned to HS256) |
| Valid token for a deleted user | 401 |
| Duplicate email (any case) | 409 |
| Create suggestion without token | 401 |
| Accept without verification | 400 |
| PATCH a rejected suggestion to accepted without methods | 400 (PATCH loads + saves, so model rules run) |
| Lines kept > suggested, or decimal lines | 400 |
| `owner` / `causedBug` in the request body | Ignored (allowlisted fields only) |
| Create in someone else's project, or read their suggestion | 404 |
| Malformed id | 404, not 500 |
| `?tool[$ne]=x` | Ignored, never reaches MongoDB as an operator |
| Flag a rejected suggestion / reject a flagged one | 409 |
| Flag twice / unflag | Keeps first flag time / clears notes and date |
| Two stale saves of the same suggestion | Second one gets 409 `CONFLICT` |
| Paging with tied sort values | Every row exactly once |
| Delete a project | Its suggestions are deleted too |
| Stats with another user's data present | Only the caller's data; bug rate over accepted + edited |

### UI (`cd client && npm test`)

Vitest and React Testing Library in jsdom. The API is stubbed, so no server is needed.

| Area | What's checked |
|---|---|
| Form rules (`suggestion-form.test.ts`) | Same rules as the server: verification required when kept, lines kept ≤ suggested, whole numbers only; switching to Rejected sets kept lines to 0 and switching back restores them; request body is trimmed |
| API client (`api.test.ts`) | Bearer token attached; empty filters left out of the query string; server errors become `ApiError` with field messages; a 401 while signed in signs you out, but not on the sign-in form; network errors; a non-JSON 403 page; 204 responses |
| Sign-in page | Signs in with what was typed; shows the server's message for wrong credentials and field errors when registering; friendly duplicate-email message; *Use demo account* fills the form without signing in; demo box hidden on Create account |
| Log suggestion dialog | Won't save accepted code without verification; sends the right body and closes; Rejected locks lines kept at 0; shows server field errors; edit mode starts from the saved values and sends an update; asks for a project first if there are none |
| Dashboard, list, detail panel | Totals and "—" for rates with nothing to divide by; empty states; opening a flagged bug; pagination and debounced search; flag-as-bug and delete both need a confirm step; a 409 conflict message is shown |
| Whole app (`App.test.tsx`) | Signed out shows sign-in; signing in loads the dashboard and the sidebar switches pages; a saved token signs you back in and a rejected one is dropped; sign out clears the token |

### Bugs found and fixed
- **Paging repeated and skipped rows** when sort values tied → `_id` tie-breaker on every sort.
- **Simultaneous reject and bug-flag** could store a rejected suggestion as a bug, and the conflict returned 500 → optimistic concurrency, 409 `CONFLICT`.
- **A test passing for the wrong reason** (HS512 token for a non-existent user) → rewritten to use a real user.
- **Sign-in "403 Forbidden" on macOS** → AirPlay Receiver owns port 5000; API moved to 5050.
- **Unreadable chart labels in dark mode** → recharts 3.8 moved the labels; class applied to them directly.
- **White scrollbars and form controls in dark mode** → the page never told the browser it was dark (`color-scheme`); now it does, with thin themed scrollbars.
- **Confirm buttons had the same name as the buttons that opened them** ("Delete" twice), which the UI tests caught → renamed to "Yes, delete" and "Save bug flag".

## Known limitations

- Suggestions are logged manually; there is no IDE plugin or automatic capture
- Projects are single-user; there are no teams or shared projects
- Line counts are entered by hand; there is no automatic diff capture
- Time saved is not measured
- No CSV export
- The weekly chart ends at the last week with activity, not the current week
- Stats weeks are fixed to the Asia/Kolkata timezone
- Two people editing the same suggestion at the same moment: the second gets a 409 and must reload, rather than merging
- The demo login is visible in the client bundle (fine for a demo; don't seed it in production)
- GitHub reports 4 moderate dependency warnings, which I haven't triaged yet
- UI tests run in jsdom, not a real browser; layout and visual checks were done by hand

## Future work

- VS Code extension to log suggestions in one click
- Team workspaces with shared stats
- Automatic diff capture from Git commits
- CSV export

---

## Credits

The UI design system (layout, panels, tags, chart styling) is reused from my own earlier project and adapted for this app. All application code was written for this assessment, with Code0 and Claude Code as described above.

**Author:** Suraj Vishwanath · [surajv5.in](https://surajv5.in) · [GitHub](https://github.com/svlord5)
