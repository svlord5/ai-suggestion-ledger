# AI Suggestion Ledger
 
> Track every AI coding suggestion you get, how you verified it, and whether it later caused a bug, so you know which tools and tasks you can trust AI with.
 
<!-- Live demo / video link: TODO -->
 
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
 
---
 
## 3. Tech stack
 
| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, TypeScript, Tailwind CSS, shadcn/ui, Recharts |
| Backend | Node.js 20+, Express 5 |
| Database | MongoDB Atlas, Mongoose |
| Auth | JSON Web Tokens, bcryptjs |
| Validation | express-validator (requests) + Mongoose `pre("validate")` rules (cross-field) |
| Testing | Jest, Supertest, mongodb-memory-server |
| AI tooling | Code0 VS Code extension |
 
---
 
## 4. Architecture
 
```
React (Vite)  ──/api──▶  Express  ──▶  Mongoose  ──▶  MongoDB Atlas
   pages, components       routes → controllers → services
   api client (JWT)        middleware: auth, validate, error
```
 
```
server/
  src/
    app.js              Express app (imported by tests)
    server.js           starts the server, connects to DB
    config/db.js
    models/             User, Project, Suggestion
    routes/             auth, projects, suggestions, stats
    controllers/
    services/           stats.service.js (aggregation pipelines)
    middleware/         auth.js, validate.js, error.js
    validators/
  tests/
client/
  src/
    lib/api.ts          fetch wrapper, attaches JWT, normalises errors
    context/            AuthContext
    components/         Panel, PageHeader, DecisionTag, SuggestionsTable, SuggestionSheet, ...
    pages/              Dashboard, Suggestions, Projects, Login, Register
```
 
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
cd server && npm test
```
 
Demo login (after seeding): `demo@example.com` / `demo-password-123`

> **Why port 5050, not 5000?** On macOS 12 and later, the AirPlay Receiver (Control Center → AirPlay Receiver, process "AirTunes") listens on port 5000. If the API is set to 5000, the client's requests reach AirPlay instead of Express and sign-in fails with `403 Forbidden`. The API therefore runs on **5050**: `curl -i http://127.0.0.1:5050/api/health` should return `{"ok":true}`.
>
> If your `server/.env` was copied from an older `.env.example` and still says `PORT=5000`, change it to `PORT=5050`. To use a different port, change both `PORT` in `server/.env` and the `/api` proxy target in `client/vite.config.ts`.
 
---
 
## 7. Screenshots / demo
 
TODO: add screenshots under `docs/screenshots/`
 
| Dashboard | Suggestions |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Suggestions](docs/screenshots/suggestions.png) |
 
| Log suggestion | Suggestion detail |
|---|---|
| ![Log](docs/screenshots/log.png) | ![Detail](docs/screenshots/detail.png) |
 
Demo video: TODO
 
---
 
## 8. AI development experience (Code0)
 
TODO: 1–2 short paragraphs, in your own words. How you used Code0 across the project, where it was most useful, where it was wrong, and how you checked its output before keeping it.
 
I also logged my own Code0 suggestions in this app while building it. The dashboard screenshot above shows real data from building this project.
 
## 9. Code0 tasks
 
Fill in each task while you do it, not at the end.
 
### Task 1: TODO, e.g. planning the architecture and API routes
- **What I asked:** TODO
- **How it helped:** TODO
- **What I verified independently:** TODO
- **Outcome:** TODO
 
### Task 2: TODO, e.g. Suggestion schema and verification rule
- **What I asked:** TODO
- **How it helped:** TODO
- **What I verified independently:** TODO
- **Outcome:** TODO
 
### Task 3: TODO, e.g. `/api/stats` aggregation pipeline
- **What I asked:** TODO
- **How it helped:** TODO
- **What I verified independently:** TODO
- **Outcome:** TODO
 
### Task 4: TODO, e.g. debugging a real bug
- **What I asked:** TODO
- **How it helped:** TODO
- **What I verified independently:** TODO
- **Outcome:** TODO
 
### Task 5: TODO, e.g. writing Supertest tests
- **What I asked:** TODO
- **How it helped:** TODO
- **What I verified independently:** TODO
- **Outcome:** TODO
 
---
 
## Testing
 
Run with `cd server && npm test`. Tests use an in-memory MongoDB, so no database setup is needed.
 
| Test | Expected |
|---|---|
| Register, then login | 201 / 200 with token |
| Login with wrong password vs unknown email | Same 401 body (no account enumeration) |
| `/me` with no, malformed, wrong-secret, expired or `alg: none` token | 401 |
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
| Delete a project | Its suggestions are deleted too |
| Stats with another user's data present | Only the caller's data; bug rate over accepted + edited |
 
TODO: test count and result, e.g. "14 tests, all passing"
 
### Bugs found and fixed
- TODO
 
## Known limitations
 
- Suggestions are logged manually; there is no IDE plugin or automatic capture
- Projects are single-user; there are no teams or shared projects
- No automatic diff capture; line counts are entered by hand
- Time saved is not measured
- No CSV export
- TODO
 
## Future work
 
- VS Code extension to log suggestions in one click
- Team workspaces with shared stats
- Automatic diff capture from Git commits
- CSV export
 
---
 
## Credits
 
The UI design system (layout, panels, tags, chart styling) is reused from my own earlier project and adapted for this app. All application code was written for this assessment.

Besides Code0, I also used Claude Code during development. The Code0 section above lists only the tasks done with Code0.
 
**Author:** Suraj Vishwanath · [surajv5.in](https://surajv5.in) · [GitHub](https://github.com/svlord5)
 