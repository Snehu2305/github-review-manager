# Test Log — GitHub Submission & Review Manager

**Environment**: Node.js v24.14.1, Windows, SQLite (`better-sqlite3` ^13.2.0), Express ^5.3.0  
**Automated Test Command**: `npm test` (`node tests/api.test.js`)  
**Execution Date**: 2026-12-07

---

## Automated API & Persistence Test Cases

| Test Case ID | Test Description | Input Data | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-01** | Valid project submission | `POST /api/submissions` with `{ title: "Auth Middleware", repoUrl: "https://github.com/octocat/Hello-World/", summary: "Implemented token verification middleware." }` | HTTP `201`, `success: true`, normalized `repo_url`, and `status: "Pending"` | HTTP `201`, `success: true`, `repo_url: "https://github.com/octocat/Hello-World"`, `status: "Pending"` | **Pass** |
| **TC-02** | Invalid GitHub repository URL validation | `POST /api/submissions` with non-GitHub domain (`gitlab.com`), malformed string (`not-a-valid-url`), whitespace (`"   "`), query string (`?tab=readme`), and subpath (`/tree/main`) | HTTP `400` validation error with `success: false` for all 5 invalid inputs | HTTP `400` with `success: false` returned for all 5 inputs | **Pass** |
| **TC-03** | Changes Requested without feedback | `PATCH /api/submissions/:id/review` with `{ status: "Changes Requested", feedback: "   " }` | HTTP `400` validation error requiring feedback | HTTP `400`, `success: false`, message `"A feedback comment is required when requesting changes"` | **Pass** |
| **TC-04** | Valid review with feedback | `PATCH /api/submissions/:id/review` with `{ status: "Changes Requested", feedback: "Add unit tests for expired JWT tokens." }` | HTTP `200`, updated `status: "Changes Requested"`, and saved `feedback` | HTTP `200`, `status: "Changes Requested"`, `feedback: "Add unit tests for expired JWT tokens."` | **Pass** |
| **TC-05** | Approved review with optional feedback | `PATCH /api/submissions/:id/review` with `{ status: "Approved" }` (no feedback field) | HTTP `200`, `status: "Approved"`, `feedback: null` | HTTP `200`, `status: "Approved"`, `feedback: null` | **Pass** |
| **TC-06** | Invalid ID, unknown record, and unknown API route handling | `PATCH /api/submissions/1e2/review`, `PATCH /api/submissions/99999/review`, `GET /api/unknown` | HTTP `400` for non-integer ID (`1e2`), HTTP `404` for missing ID and unknown `/api/*` route | HTTP `400`, HTTP `404`, HTTP `404` (`success: false`) respectively | **Pass** |
| **TC-07** | SQLite auto-initialization & persistence across restart | Start server with no pre-existing DB file (`DB_PATH` in temp dir), create & review submissions, stop server, restart server, `GET /api/submissions` | DB file auto-created; after restart `GET /api/submissions` returns `count: 2` with persisted `status` and `feedback` | DB auto-created on first start; after restart returned `count: 2` and persisted `Changes Requested` + feedback | **Pass** |

---

## Manual Browser UI Verification

| Test Case ID | Test Description | Input Data | Expected Result | Actual Result | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **TC-M1** | Developer Screen interactive form validation & submission in browser | Submit blank/invalid form and valid form in browser UI (`http://localhost:5000`) | Inline error messages focus invalid fields; valid submission adds card to Recent Deliverables as `Pending` | Not executed in a live browser session | **Pending** |
| **TC-M2** | Reviewer Screen interactive review & responsive layout check | Switch to Reviewer tab on desktop & mobile viewports, filter by status, select `Changes Requested` without comment, then submit with comment | Client blocks empty comment on `Changes Requested`, saves valid review, updates badges and counters immediately | Not executed in a live browser session | **Pending** |

---

## Bugs Identified & Fixed During Code Inspection

### Bug 1: Module path mismatch caused server crash on startup (original base)
- **Cause**: The database module lived in `datadabase/db.js` and `server.js` imported `./datadabase/db`, while `controllers/submissionController.js` imported `../database/db`, causing `Error: Cannot find module '../database/db'` on startup.
- **Fix**: Renamed the directory to `database/` and updated `server.js` to `require("./database/db")`.
- **Verification**: Verified server startup via `node server.js` and `npm test` with zero module resolution errors.

### Bug 2: SQLite WAL files tracked in Git due to incomplete `.gitignore`
- **Cause**: `database/db.js` enables SQLite WAL mode (`journal_mode = WAL`), creating `database/submissions.db-shm` and `database/submissions.db-wal`. Because `.gitignore` only listed `database/*.db`, those WAL files were committed to Git (`git ls-files` showed both files tracked).
- **Fix**: Updated `.gitignore` to `database/*.db*` and untracked `database/submissions.db-shm` and `database/submissions.db-wal` via `git rm --cached`.
- **Verification**: Verified `.gitignore` pattern and Git index removal.

### Bug 3: `GET /api/submissions` omitted total submission count
- **Cause**: `listSubmissions` in `controllers/submissionController.js` returned `{ success: true, submissions }` without a `count` field.
- **Fix**: Added `count: submissions.length` to the `GET /api/submissions` response payload.
- **Verification**: Verified `count: 0` on empty DB and `count: 2` after creating two submissions in `tests/api.test.js` (`TC-07`).

### Bug 4: Validator & route ID edge cases
- **Cause**:
  1. `validateSubmission` and `validateReview` checked `typeof data !== "object"`, which allowed JSON arrays (`[]`) through to destructuring.
  2. `new URL(repoUrl)` accepted GitHub URLs containing query strings (`?tab=readme`), hash fragments, embedded credentials (`user:pass@`), or `.` / `..` path segments.
  3. `reviewSubmission` validated `:id` with `Number(req.params.id)` + `Number.isInteger(id)`, which accepted scientific notation strings like `"1e2"`.
- **Fix**: Added `!Array.isArray(data)` via `isPlainObject`, tightened `parseGithubRepoUrl` in `validators/submissionValidator.js` to validate HTTPS, `github.com`/`www.github.com`, no credentials/query/hash, and valid GitHub owner/repo segment patterns, and validated `:id` with `/^[1-9]\d*$/` in `controllers/submissionController.js`.
- **Verification**: Covered by `TC-02` and `TC-06` in `npm test`, all passing.
