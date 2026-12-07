# Test Log — GitHub Submission & Review Manager

**Environment**: Node.js v24.14.1, Windows, SQLite (`better-sqlite3` ^13.2.0), Express ^5.3.0  
**Automated Test Command**: `npm test` (`node tests/api.test.js`)  
**Execution Date**: 2026-12-07

---

## Automated API, Validation & Persistence Test Cases

| Test Case ID | Test Description | Input Data | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-00** | SQLite auto-initialization & first-run demo seeding | Start `server.js` with non-existent `DB_PATH`, then `GET /api/submissions` | DB file & `submissions` table created automatically; `3` default demo records seeded (`count: 3`) | DB file created on startup; `GET /api/submissions` returned HTTP `200`, `count: 3` | **Pass** |
| **TC-01** | Valid project submission | `POST /api/submissions` with `{ title: "Auth Middleware", repoUrl: "https://github.com/octocat/Hello-World/", summary: "Implemented token verification middleware." }` | HTTP `201`, `success: true`, normalized `repo_url`, and `status: "Pending"` | HTTP `201`, `success: true`, `repo_url: "https://github.com/octocat/Hello-World"`, `status: "Pending"` | **Pass** |
| **TC-02** | Server rejection of invalid GitHub repository URLs | `POST /api/submissions` with non-GitHub domain (`gitlab.com`), malformed URL (`not-a-valid-url`), blank (`"   "`), query param (`?tab=readme`), and subpath (`/tree/main`) | HTTP `400` validation error (`success: false`) for all 5 invalid inputs | HTTP `400` (`success: false`, `message` and `error` populated) returned for all 5 inputs | **Pass** |
| **TC-03** | Failure to request changes when feedback comment is missing | `PATCH /api/submissions/:id/review` with `{ status: "Changes Requested", feedback: "   " }` | HTTP `400` validation error requiring feedback | HTTP `400`, `success: false`, message `"A feedback comment is required when requesting changes"` | **Pass** |
| **TC-04** | Valid `Changes Requested` review with feedback | `PATCH /api/submissions/:id/review` with `{ status: "Changes Requested", feedback: "Add unit tests for expired JWT tokens." }` | HTTP `200`, updated `status: "Changes Requested"`, and saved `feedback` | HTTP `200`, `status: "Changes Requested"`, `feedback: "Add unit tests for expired JWT tokens."` | **Pass** |
| **TC-05** | Successful approval save (feedback optional) | `PATCH /api/submissions/:id/review` on a `Pending` submission with `{ status: "Approved" }` (no feedback) | HTTP `200`, `status: "Approved"`, `feedback: null` | HTTP `200`, `status: "Approved"`, `feedback: null` | **Pass** |
| **TC-06** | Invalid route ID, missing submission, and unknown API route | `PATCH /api/submissions/1e2/review`, `PATCH /api/submissions/99999/review`, `GET /api/unknown` | HTTP `400` for non-integer ID (`1e2`), HTTP `404` for missing ID and unknown `/api/*` route | HTTP `400`, HTTP `404`, HTTP `404` (`success: false`) respectively | **Pass** |
| **TC-07** | Record retention & no duplicate seeding after server restart | Stop `server.js`, restart `server.js` against the same `DB_PATH`, then `GET /api/submissions` | HTTP `200`, `count: 4` (3 seeded + 1 created), persisted `Changes Requested` + feedback and `Approved` status, zero duplicate demo rows | HTTP `200`, `count: 4`, both updated statuses and feedback persisted cleanly across restart | **Pass** |

---

## Manual Browser UI Verification

| Test Case ID | Test Description | Input Data | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-M1** | Developer Screen interactive form validation & submission in browser | Submit invalid and valid forms in browser UI (`http://localhost:5000`) | Inline validation errors focus invalid fields; valid submission adds card to Recent Deliverables as `Pending` | Not executed in a live browser session | **Pending** |
| **TC-M2** | Reviewer Screen interactive review & responsive layout check | Switch to Reviewer tab on desktop & mobile widths, filter by status, test `Changes Requested` without comment, then save valid reviews | Client blocks empty comment on `Changes Requested`, saves valid `Changes Requested` / `Approved` updates immediately | Not executed in a live browser session | **Pending** |

---

## Bugs Identified & Fixed During Code Inspection

### Bug 1: Module path mismatch caused server crash on startup (original base)
- **Cause**: The database module was located at `datadabase/db.js` and imported as `./datadabase/db` in `server.js`, while `controllers/submissionController.js` imported `../database/db`, causing `Error: Cannot find module '../database/db'` when starting the server.
- **Fix**: Renamed the folder to `database/` and updated `server.js` to `require("./database/db")`.
- **Verification**: Verified server startup and all API calls via `npm test`.

### Bug 2: SQLite WAL files tracked in Git due to incomplete `.gitignore`
- **Cause**: `database/db.js` enables SQLite WAL mode (`journal_mode = WAL`), generating `database/submissions.db-shm` and `database/submissions.db-wal`. Because `.gitignore` only ignored `database/*.db`, both WAL files were committed to Git (`git ls-files` showed them tracked).
- **Fix**: Updated `.gitignore` to `database/*.db*` and untracked `database/submissions.db-shm` and `database/submissions.db-wal` via `git rm --cached`.
- **Verification**: Confirmed via `git status -s` that SQLite database/WAL files are untracked and ignored.

### Bug 3: `GET /api/submissions` omitted submission count
- **Cause**: `listSubmissions` in `controllers/submissionController.js` returned `{ success: true, submissions }` without a `count` field.
- **Fix**: Added `count: submissions.length` to the `GET /api/submissions` JSON response.
- **Verification**: Asserted `count === 3` on initial seeded launch and `count === 4` after creating a new submission and restarting (`TC-00`, `TC-07`).

### Bug 4: Validator & route ID edge cases
- **Cause**:
  1. `validateSubmission` and `validateReview` checked `typeof data !== "object"`, which allowed JSON arrays (`[]`) through to destructuring.
  2. `new URL(repoUrl)` accepted GitHub URLs with query strings (`?tab=readme`), hash fragments, embedded credentials (`user:pass@`), or `.` / `..` path segments.
  3. `reviewSubmission` validated `:id` with `Number(req.params.id)` + `Number.isInteger(id)`, accepting scientific notation strings like `"1e2"`.
- **Fix**: Added `isPlainObject` (`!Array.isArray(data)`), enforced strict URL checks in `parseGithubRepoUrl` (`validators/submissionValidator.js`), returned both `message` and `error` on HTTP `400` validation responses, and validated `:id` with `/^[1-9]\d*$/` in `controllers/submissionController.js`.
- **Verification**: Covered by `TC-02` and `TC-06` in `npm test`, all passing.
