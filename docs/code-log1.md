# Code0 Task 3: Test run, service review and bug fixes

**Branch:** `feat/backend-api`
**Code0 plan file:** `~/.code0/plans/ai-suggestion-ledger-backend-api-review.md`



## What I asked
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

- Reviewed the plan before approving it, and asked for the four auth tests and the date fix to be added to it
- Checked the wrong-branch diagnosis in git (`git branch`, `git log`) before deleting the stale branch
- Baseline: the first real run passed 39 of 39, so there were no failures to fix
- The pagination test failed before the fix (7 items returned, only 4 unique) and passed after
- The concurrency test showed the broken state before the fix (a rejected suggestion saved as a bug, returned as a 500) and a 409 after
- Code0 found that its first HS512 test passed for the wrong reason, by temporarily removing the HS256 pin; it rewrote the test so it fails without the pin
- Ran `npm test` on my own machine after merging: 47 of 47 passing

## Outcome

- 47 tests, all passing
- Paging is stable when sort values tie
- Simultaneous edits can no longer break the "rejected can't cause a bug" rule; the losing request gets a 409
- Auth tests now cover algorithm pinning, deleted users, operator injection and password hashing
- Commits: `1e917fd`, `d63abd0`, `96b5da5`, `2291cae`, `d8be6b2`
