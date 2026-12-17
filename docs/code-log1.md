# Code0 Task 3: Test run, service review and bug fixes

**Branch:** `feat/backend-api`
**Code0 plan file:** `~/.code0/plans/ai-suggestion-ledger-backend-api-review.md`



## What i asked
I had a backend (auth, projects, suggestions, bug flag, stats, seed, tests) on `feat/backend-api` that had never been run against a real database. I asked Code0 to:

1. Read `server/src` and `server/tests` and compare them with its earlier batch-2 auth plan.
2. Run `npm install && npm test`, and explain the root cause of any failure **before** changing code.
3. Review `services/suggestion.service.js` and `services/stats.service.js` for bugs the tests miss, and add a test for anything real.
4. (Added after the first plan) Add four missing auth tests and fix a wrong date in a stats test fixture.

I required a plan first, which I reviewed and approved before any code changed.

## How Code0 helped

**Compared the existing code with its own plan.** It found the differences were small and listed each one with whether it mattered: one 401 for all bad tokens, `req.valid` instead of calling `matchedData` in controllers, `mongoose.isValidObjectId`, and a configurable bcrypt cost.

**Found two real bugs the tests didn't cover:**

| Bug | Why it happens | Fix |
|---|---|---|
| Paging repeats or skips rows | Every sort uses one field (title, createdAt, lines) with no tie-breaker. MongoDB doesn't guarantee an order for equal values, so `skip` + `limit` can return the same row on two pages. The seed data has many repeated titles, so this would show up in the demo. | Add `_id` as the last sort key in every sort option. |
| A simultaneous "reject" and "flag as bug" can break the core rule | Both requests load the same unflagged, accepted suggestion, each passes its own check, and each saves only its own fields. The stored result is "rejected **and** caused a bug", which the app is supposed to forbid. Two tabs or a double-click is enough. | Turn on Mongoose `optimisticConcurrency` for suggestions, so the second, stale save fails with a `VersionError`. The error handler turns that into **409 CONFLICT** ("changed by another request, reload"). |

**Added four auth tests:**
- An HS512 token signed with the **correct** secret → 401. This proves the algorithm is pinned to HS256, since this token only fails because of the pin.
- A valid token for a user who was deleted → 401 `INVALID_TOKEN`
- `{"$ne": ""}` as the login email (NoSQL injection attempt) → 400, no token
- The stored password hash is a bcrypt hash, not the password itself

**Fixed a test fixture.** A stats test called 1 Dec 2026 a Monday; it's a Tuesday. Code0 changed the date to Monday 30 Nov (00:00 IST), so the fixture matches a real week start.

**Checked and left unchanged:** ObjectId casting in aggregations, no divide-by-zero in rates, bug rate measured over accepted + edited only, no data leaking between users through `?project=`, `owner`/`causedBug` can't be set through PATCH.

## A problem along the way

The first "Run all" built on Code0's old batch-2 branch, which had been reset to `master`, instead of `feat/backend-api`. `npm test` printed "No tests found". Code0 noticed this wasn't a real pass, **stopped without changing any files**, and explained the cause. I switched to `feat/backend-api`, deleted the stale branch, and re-ran it.

## What I verified independently

- TODO: reviewed the plan before approving it, and added the four auth tests and the date fix myself
- TODO: checked the wrong-branch diagnosis with `git branch` / `git log` before deleting the branch
- TODO: baseline result, e.g. "X passed, Y failed on the first run", plus the cause of each failure
- TODO: pagination test before the fix: failed / passed (Code0 warned it might not reproduce on a small dataset)
- TODO: concurrency test before the fix showed the broken state (rejected + bug), and after the fix the second save got 409
- TODO: read the final diff for `suggestion.service.js`, `Suggestion.js` and `error.js`
- TODO: final `npm test` result: N tests, all passing

## Outcome

- TODO: final test count and result
- Paging is stable when sort values tie
- Simultaneous edits can no longer break the "rejected can't cause a bug" rule; the losing request gets a 409
- Auth tests now cover algorithm pinning, deleted users, operator injection and password hashing
- Commits: TODO (hashes)