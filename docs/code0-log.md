# Code0 task 1: planning the architecture from my reused UI

Before writing any server code, I asked Code0 to review the existing client code I was reusing (from an earlier project of mine) and to see how much of it I could keep. It read the whole project, pointed out issues, improvements and fixes, and explained how to adapt the old code to the new app. What I liked most was how clear, precise and easy to follow its answer was.

| | |
|---|---|
| **What I asked** | Analyse the reused client; propose the server structure, schemas, routes and edge cases |
| **How it helped** | Mapped each client component to a screen in this app; found the FastAPI-style error parsing and the UTC/IST time bug in the reused code; proposed the schema with cross-field validation |
| **What I verified myself** | Checked its file and line references in `App.tsx` and `incidents.tsx`; added the missing tools (`CLAUDE_CODE`, `ANTIGRAVITY`) to its enum; chose to return 409 when a flagged suggestion is rejected; cut the stats date filters to keep the scope realistic |
| **Outcome** | The final structure and rules, as described in the [README](../README.md) |

## What I asked

> I'm building a MERN app called AI Suggestion Ledger. Developers log AI coding suggestions per project: tool, task type, prompt, summary, decision (accepted / edited / rejected), verification methods, lines suggested and kept. They can flag a suggestion as having caused a bug, and see stats per tool and task type. Rule: accepted or edited suggestions must have at least one verification method. Only accepted or edited ones can be flagged as bugs.
>
> The `client/` folder is an existing Vite + React + TypeScript + shadcn UI from another project of mine that I'm reusing. Please:
>
> 1. Explain the structure of `client/` and which components I can reuse for a dashboard, a table with a detail side sheet, and a create dialog.
> 2. Propose the Express + Mongoose folder structure for `server/`, the Mongoose schemas, and the REST API routes.
> 3. Point out edge cases I should validate.

## Screenshots

| Code0 reading the project before answering | The proposed REST API | Edge cases to validate |
|---|---|---|
| ![Code0 listing and reading the client files before answering](screenshots/code0-task1-reading.png) | ![Code0's proposed REST API routes table](screenshots/code0-task1-api.png) | ![Code0's list of edge cases: PATCH, bug flag, numbers, ownership](screenshots/code0-task1-edge-cases.png) |

## What I did with it

- **Kept:** the folder structure, the one error format with a `fields` map, the cross-field rules in the model, "PATCH = load, assign, save" instead of `findByIdAndUpdate`, allowlisting fields with `matchedData()`, casting the owner id to `ObjectId` in aggregations, and bug rate over accepted + edited only.
- **Changed:** added `CLAUDE_CODE` and `ANTIGRAVITY` to the tools; renamed `CLAUDE` to match.
- **Decided** the open questions it raised: 409 "unflag first" when rejecting a flagged suggestion; a rejected suggestion may still list verification methods; the accepted vs edited line counts are a UI hint, not a server rule.
- **Cut for time:** stats date filters (`from`, `to`, `tz`); weeks use a fixed Asia/Kolkata timezone instead.

---

<details>
<summary><strong>Code0's full answer</strong> (click to expand)</summary>

> I read all of `client/` and your root `README.md`. Both are uncommitted, so this comes from the working tree, not the index. Your README already sketches the server layout and API, so the proposal below builds on it rather than replacing it. I haven't changed any files.

### 1. What's in `client/`

It's the Drone Security Analyst app with its data layer still in place. The design system is generic; the data code is all drone-specific.

```
client/
  vite.config.ts        "@" alias → src; proxies /api and /media to :8000 (the old Python server)
  components.json       shadcn config (radix-nova style, lucide icons)
  src/
    main.tsx            mounts <App/> inside TooltipProvider
    App.tsx             the whole shell: sidebar nav, sticky header, PageHeader, hash-based views
                        (#overview, #alerts…), data loading, Metric tile, RunIndicator popover
    index.css           Tailwind v4 + design tokens (neutral greys, one blue accent, 4px radius, IBM Plex)
    lib/
      utils.ts          cn()                                         keep
      api.ts            drone types + fetch wrapper                  rewrite; keep only json<T>()
      time.ts           hardcodes IST, slices ISO strings            replace
    components/
      ui/               21 shadcn primitives                         keep all
      panel.tsx         Panel, Empty, PageHeader                     keep as-is
      severity.tsx      SeverityTag + colour maps                    adapt → DecisionTag
      incidents.tsx     LatestIncidents, IncidentsTable, IncidentSheet, Field   adapt
      new-run-dialog.tsx                                             adapt → create dialog
      activity-chart.tsx  Recharts stacked bar in ChartContainer     adapt → weekly trend
      logs.tsx          Panel with a search input in its header      reuse the filter pattern
      autocomplete.tsx  input + grouped suggestion popover           reusable as-is
      frame-index.tsx   filter bar + results table                   reference for the filter bar
      time-range.tsx, map-panel.tsx, assistant.tsx                   delete
```

#### What to reuse for each screen

**Dashboard**

- `PageHeader` and `Panel` (`panel.tsx`) as the page skeleton.
- `Metric` (`App.tsx:280`): the KPI tile. The grid at `App.tsx:211` gives you a row of 5 tiles: total, acceptance %, edit %, bug rate, verification coverage. Move it into its own component.
- `ActivityChart`: same `ChartContainer` + stacked `BarChart` setup. Swap person/vehicle for accepted/edited/rejected per week.
- `LatestIncidents` becomes a "Recently flagged bugs" list. Its row button opens the same sheet as the table.
- `Table` inside a `Panel` for the per-tool and per-task-type breakdowns (the columns are rates).

**Table with a detail side sheet**

- `IncidentsTable` + `IncidentSheet` (`incidents.tsx`) is exactly this pattern. `App` holds open state (`App.tsx:79`), a row click sets it, and the `<Sheet>` renders at the root (`App.tsx:240`).
- `SeverityTag` becomes `DecisionTag`. Reuse its tinted palette: green for accepted, yellow (medium) for edited, grey (info) for rejected, red (critical) for the "Caused bug" tag.
- `Field` (bottom of `incidents.tsx`) holds the sheet's label/value pairs: prompt, summary, file, verification methods, lines.
- The search input in the Logs header plus `Select` gives you the filter bar. Keep the filtering on the server, because you're paginating.
- `DropdownMenu` (present but unused) works for row actions: edit, delete, flag bug.

**Create dialog**

- `NewRunDialog` has the structure you want: `Dialog` + `Label`/`Input`/`Select`, an inline error line, and a disabled submit (`canStart`). Drop the `Tabs` and `Switch`.
- `Textarea` (present, unused) for the prompt and summary. `Command` or `Autocomplete` if you want a tool picker with free entry.
- Missing pieces: run `npx shadcn add checkbox alert-dialog`. You need checkbox for the verification methods and alert-dialog to confirm deletes. Pagination is simple enough to write with two `Button`s.
- Use the same component for edit by passing an `initial` prop.

#### Things to clean up when you adapt it

- `vite.config.ts`: point the proxy at `http://localhost:5000` and remove `/media`.
- `lib/api.ts`: it reads `body.detail`, which is FastAPI's error shape. Change it to whatever error shape your Express server returns, and add the `Authorization: Bearer` header. It also exports an interface named `Suggestions` (autocomplete hints), which will clash with your domain type, so delete it.
- `lib/time.ts`: `hhmm()` slices the ISO string. Mongo returns UTC (`…Z`), so it would show UTC labelled as "IST". Replace it with `Intl.DateTimeFormat`.
- Dependencies to remove: `leaflet`, `react-leaflet`, `@types/leaflet`, and `cn`. Nothing imports the `cn` npm package; `cn()` comes from `lib/utils.ts`. Also remove the `.leaflet-*` rules at the end of `index.css`.
- `App.tsx` has no router, which is fine for in-app views. Login/register is just "no token, so render the auth page", or you can add react-router if you want real URLs.

### 2. Server proposal

#### Folder structure

This matches your README, with a few additions:

```
server/
  package.json                 "type": "module"; scripts: dev, start, test, seed
  .env.example                 PORT, MONGODB_URI, JWT_SECRET, JWT_EXPIRES_IN, CLIENT_ORIGIN
  src/
    server.js                  connect DB, then app.listen
    app.js                     express(), json limit, cors, routes, 404, error handler (no listen, so Supertest can import it)
    config/
      db.js
      env.js                   read and check required env vars at startup (fail fast if JWT_SECRET is missing)
    constants/
      enums.js                 TOOLS, TASK_TYPES, DECISIONS, VERIFICATION_METHODS: shared by models and validators
    models/
      User.js  Project.js  Suggestion.js
    routes/
      auth.routes.js  projects.routes.js  suggestions.routes.js  stats.routes.js
    controllers/               thin: read req, call service, send res
    services/
      suggestion.service.js    business rules (verification, bug flag, decision changes)
      stats.service.js         aggregation pipelines
    middleware/
      auth.js                  verify JWT, set req.user.id
      validate.js              run express-validator results → 400
      validateObjectId.js      bad :id → 404 instead of a CastError 500
      error.js                 one JSON error shape; map 11000 → 409, ValidationError → 400
    validators/
      auth.validators.js  project.validators.js  suggestion.validators.js  stats.validators.js
    utils/
      ApiError.js              new ApiError(409, "BUG_ON_REJECTED", "…")
      asyncHandler.js          (unnecessary on Express 5, which forwards rejected promises)
  scripts/seed.js
  tests/
    setup.js                   mongodb-memory-server
    auth.test.js  suggestions.test.js  stats.test.js
```

Use one error shape everywhere, e.g. `{ error: { code, message, fields?: { linesKept: "…" } } }`. The `fields` map lets the dialog show errors next to the right input.

#### Mongoose schemas

```js
// constants/enums.js
export const DECISIONS = ["ACCEPTED", "EDITED", "REJECTED"];
export const VERIFICATION_METHODS = ["TESTS", "MANUAL_TESTING", "CODE_REVIEW", "DOCS"];
export const TASK_TYPES = ["FEATURE", "BUG_FIX", "REFACTOR", "TESTS", "DOCS", "CONFIG", "OTHER"];
export const TOOLS = ["CODE0", "COPILOT", "CURSOR", "CLAUDE", "CHATGPT", "OTHER"]; // or free text, see below
```

```js
// models/User.js
const userSchema = new Schema({
  name:         { type: String, required: true, trim: true, maxlength: 80 },
  email:        { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
}, { timestamps: true });
```

```js
// models/Project.js
const projectSchema = new Schema({
  owner:       { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
  name:        { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 1000 },
  repoUrl:     { type: String, trim: true },
}, { timestamps: true });
projectSchema.index({ owner: 1, name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } }); // no duplicate names per user, case-insensitive
```

```js
// models/Suggestion.js
const suggestionSchema = new Schema({
  owner:    { type: ObjectId, ref: "User", required: true },     // copied from project: one-field ownership checks, faster stats
  project:  { type: ObjectId, ref: "Project", required: true },
  tool:     { type: String, enum: TOOLS, required: true },
  taskType: { type: String, enum: TASK_TYPES, required: true },
  title:    { type: String, required: true, trim: true, maxlength: 140 },
  prompt:   { type: String, trim: true, maxlength: 10000 },
  summary:  { type: String, trim: true, maxlength: 5000 },
  filePath: { type: String, trim: true, maxlength: 500 },
  decision: { type: String, enum: DECISIONS, required: true },
  verification: {
    methods: { type: [{ type: String, enum: VERIFICATION_METHODS }], default: [] },
    notes:   { type: String, trim: true, maxlength: 2000 },
  },
  linesSuggested: { type: Number, required: true, min: 0, validate: Number.isInteger },
  linesKept:      { type: Number, required: true, min: 0, validate: Number.isInteger },
  causedBug:    { type: Boolean, default: false },
  bugNotes:     { type: String, trim: true, maxlength: 2000 },
  bugFlaggedAt: { type: Date, default: null },
}, { timestamps: true });

// Cross-field rules, a second line of defence after the validators
suggestionSchema.pre("validate", function () {
  this.verification.methods = [...new Set(this.verification.methods)];
  const kept = this.decision !== "REJECTED";
  if (kept && this.verification.methods.length === 0)
    this.invalidate("verification.methods", "Accepted or edited suggestions need at least one verification method");
  if (this.linesKept > this.linesSuggested)
    this.invalidate("linesKept", "Lines kept cannot exceed lines suggested");
  if (!kept && this.linesKept !== 0)
    this.invalidate("linesKept", "A rejected suggestion keeps 0 lines");
  if (!kept && this.causedBug)
    this.invalidate("causedBug", "Only accepted or edited suggestions can be flagged");
});

suggestionSchema.index({ owner: 1, project: 1, createdAt: -1 }); // list and filter
suggestionSchema.index({ owner: 1, tool: 1, taskType: 1 });      // stats
suggestionSchema.index({ title: "text", summary: "text", prompt: "text", filePath: "text" });
```

One design call for you: should `tool` be an enum or free text? An enum keeps per-tool stats clean (no "Copilot" vs "copilot" split). Free text plus a normalised `toolKey` is more flexible. I'd start with the enum plus `OTHER`.

#### REST API

These are your README routes with the query and body details filled in. Every route except register and login needs auth, and every query includes `owner: req.user.id`.

| Method | Route | Notes |
|---|---|---|
| POST | `/api/auth/register` | `{name,email,password}` → 201 `{token,user}`; duplicate email → 409 |
| POST | `/api/auth/login` | → 200 `{token,user}`; wrong email *or* password → the same 401 |
| GET | `/api/auth/me` | → `{user}` |
| GET | `/api/projects` | your projects, each with a `suggestionCount` |
| POST | `/api/projects` | `{name,description?,repoUrl?}` → 201 |
| GET | `/api/projects/:id` | 404 if it's not yours |
| PATCH | `/api/projects/:id` | rename or edit |
| DELETE | `/api/projects/:id` | → 204, and deletes its suggestions too |
| GET | `/api/suggestions` | `?project&tool&taskType&decision&causedBug=true\|false&q&from&to&sort=-createdAt&page=1&limit=20` → `{items,page,limit,total,totalPages}` |
| POST | `/api/suggestions` | → 201; checks the project belongs to you |
| GET | `/api/suggestions/:id` | detail for the sheet |
| PATCH | `/api/suggestions/:id` | edits all fields except `owner`, `causedBug`, `bugNotes`, `bugFlaggedAt` |
| DELETE | `/api/suggestions/:id` | → 204 |
| PATCH | `/api/suggestions/:id/bug` | `{causedBug:true, bugNotes}` or `{causedBug:false}`; REJECTED → 409 |
| GET | `/api/stats` | `?project&from&to&tz=Asia/Kolkata` → `{totals, rates, byTool[], byTaskType[], weekly[]}` |

One `/api/stats` call (using `$facet`) means the dashboard loads in a single request. Each row in `byTool` and `byTaskType` has: count, accepted, edited, rejected, acceptanceRate, editRate, bugRate, verificationCoverage, keptRatio.

### 3. Edge cases to validate

**The two core rules**

1. **PATCH only sends part of the document.** If you use `findByIdAndUpdate`, the `pre("validate")` hook never sees the full document. For example, `PATCH {decision:"ACCEPTED"}` on a rejected suggestion with no methods would slip through. Load the document, `Object.assign` the allowed fields, then `save()`. This is the most likely real bug.
2. **Changing the decision to REJECTED while `causedBug` is true.** Either return 409 ("unflag first") or clear the flag automatically. I'd return 409 so data isn't lost silently. Pick one and test it.
3. **Emptying `verification.methods`** on an accepted or edited suggestion via PATCH must return 400.
4. **Bug-flag body edge cases:** `causedBug: "true"` (a string), a missing field, or `bugNotes` without the flag. Set `bugFlaggedAt` on the server. Unflagging clears the notes and date. Flagging twice should be idempotent and keep the first `bugFlaggedAt`.
5. **REJECTED with methods selected:** decide whether to allow it (harmless) or strip them. Also decide whether rejected suggestions count toward "verification coverage". They shouldn't; that metric's denominator is accepted + edited.
6. **The dialog has to match.** When decision is ACCEPTED or EDITED, require a method and disable submit. When it's REJECTED, set lines kept to 0 and disable it. The server still has the final say.

**Numbers**

1. `linesKept > linesSuggested`; negatives; decimals (`3.5`); numbers sent as strings (`"10"`, which you should convert with `.toInt()`); absurdly large values (add a `max`, e.g. 100000); `linesSuggested = 0`. Is a 0-line suggestion valid? It is for advice-only suggestions.
2. For ACCEPTED, should `linesKept === linesSuggested`? If not, what's the difference between accepted and edited? Either enforce it, or treat it as a hint in the UI.

**Ownership and IDs**

1. An invalid ObjectId in `:id` or `?project=` → 404 (or 400), never a 500 CastError.
2. Creating a suggestion under someone else's project, or changing `project` to one in PATCH → 404. Check that the project belongs to you, not just that it exists.
3. **Mass assignment:** a body containing `owner`, `_id`, `causedBug`, `bugFlaggedAt` or `createdAt` must be ignored. Allowlist fields with `matchedData()`; don't spread `req.body`.
4. Deleting a project must remove its suggestions, or stats will count orphans.

**Query strings**

1. **NoSQL injection:** Express's query parser turns `?tool[$ne]=x` into an object. Check that every filter is a string in its enum, or use `express-mongo-sanitize` or the "simple" query parser.
2. **Free-text search:** use the `$text` index or escape regex characters (`q=.*(` would crash or be slow with a raw `$regex`).
3. **Pagination:** page at least 1, limit capped (e.g. 100), page beyond the last page returns empty items. Allowlist sort fields.
4. `from` later than `to`; invalid dates.

**Stats**

1. Dividing by zero for a tool with no accepted or edited suggestions: return `null` (shown as "—"), not `NaN` or 0.
2. `keptRatio` should be `sum(kept) / sum(suggested)`, not the average of per-row ratios (a 0-line row would divide by zero).
3. Bug rate denominator is accepted + edited, since rejected suggestions can't cause bugs.
4. **Aggregations don't cast types:** `$match: { owner: req.user.id }` with a string matches nothing. Wrap it with `new Types.ObjectId(...)`. This is a classic "stats return zeros" bug and worth a test.
5. **Weekly buckets:** use `$dateTrunc: { unit: "week", timezone }`, otherwise weeks split at UTC midnight. Fill in empty weeks so the chart has no gaps.

**Auth**

1. Lowercase and trim emails before the unique check, and map error 11000 to 409. Return the same 401 message for an unknown email and a wrong password. `passwordHash` uses `select: false`, so you'll need `.select("+passwordHash")` in login. Return 401 for expired, malformed or `alg:none` tokens (pin `algorithms: ["HS256"]`). Enforce a minimum password length and a bcrypt-safe maximum (72 bytes).
2. **Body size:** `express.json({ limit: "100kb" })`, since prompts can be long. Cap `prompt` at the schema level too.

> The next step is writing the server code. That's several files plus a new schema and API, so it would go through a plan you approve first. I'd add two tests early: "PATCH to ACCEPTED without methods → 400" and "stats with a string owner", because those two bugs are the easiest to miss.

</details>
