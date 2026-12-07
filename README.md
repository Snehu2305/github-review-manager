# GitHub Submission & Review Manager

A full-stack web application that gives remote software teams a single workspace to submit GitHub repository deliverables and track review status (`Pending`, `Approved`, or `Changes Requested`) without losing links in chat.

## Main Features

- **Developer Screen**: Submit a project title, public GitHub repository URL (`https://github.com/<owner>/<repo>`), and short summary. Inputs are validated on both client and server, and every new submission is saved with status `Pending`.
- **Deliverables Tracker**: View submitted repositories with live status badges, timestamps, and reviewer feedback.
- **Reviewer Screen**: Filter submissions by search query or status, choose `Approved` or `Changes Requested`, enforce a mandatory feedback comment when requesting changes (optional when approving), and update records immediately.
- **Persistent SQLite Storage**: Automatically initializes a single `submissions` table on startup and seeds default demo submissions once if the table is empty, preserving all records across server restarts.

## Technology Stack

- **Backend**: Node.js, Express 5 (`express`, `cors`, `dotenv`)
- **Database**: SQLite via `better-sqlite3` (WAL mode)
- **Frontend**: Vanilla HTML5, CSS3, and JavaScript (`public/`)
- **Dev Tooling**: `nodemon`

## Project Folder Structure

```text
github-review-manager/
├── controllers/
│   └── submissionController.js   # Request handlers for create, list, and review
├── database/
│   └── db.js                     # SQLite connection, auto-schema & first-run demo seed
├── public/
│   ├── css/
│   │   └── styles.css            # Responsive light/dark/high-contrast UI styles
│   ├── js/
│   │   └── app.js                # Developer & Reviewer UI logic and validation sync
│   └── index.html                # Single-page workspace with accessible tabs
├── routes/
│   └── submissionRoutes.js       # Three REST endpoints under /api/submissions
├── tests/
│   └── api.test.js               # Automated API, validation & persistence test suite
├── validators/
│   └── submissionValidator.js    # Server-side payload & GitHub URL validation
├── .gitignore
├── package.json
├── README.md
├── server.js                     # Express app entrypoint
└── TEST_LOG.md                   # Verified test log & bug inspection report
```

## Prerequisites

- **Node.js** v18+ (includes built-in `fetch` used by `tests/api.test.js`; tested on Node.js v24)
- **npm** (bundled with Node.js)

## Quick-Start Installation

1. Clone the repository and enter the directory:
   ```bash
   git clone https://github.com/Snehu2305/github-review-manager.git
   cd github-review-manager
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. *(Optional)* Create a `.env` file to customize the port (defaults to `5000`):
   ```env
   PORT=5000
   ```

## Required npm Commands

- `npm start` — Start the server (`node server.js`)
- `npm run dev` — Start the development server with auto-reload (`nodemon server.js`)
- `npm test` — Run the automated API, validation, and SQLite restart-persistence test suite (`node tests/api.test.js`)

## Starting & Accessing the Application

Start the server in development mode or production mode:

```bash
npm run dev
# or
npm start
```

Open your browser at:

```text
http://localhost:5000
```

On initial launch against an empty database, `database/db.js` automatically creates `database/submissions.db` and seeds 3 default demo submissions (`Pending`, `Changes Requested`, and `Approved`) so both screens are immediately usable.

## REST API Endpoints

All submission endpoints are mounted under `/api/submissions` and use parameterized SQLite queries.

### 1. Create Submission — `POST /api/submissions`

Validates `title`, `repoUrl`, and `summary` on the server and saves the record with `status: "Pending"`.

**Request Body:**
```json
{
  "title": "Auth Middleware",
  "repoUrl": "https://github.com/octocat/Hello-World",
  "summary": "Implemented token verification middleware."
}
```

**Success Response (`201 Created`):**
```json
{
  "success": true,
  "message": "Submission created successfully",
  "submission": {
    "id": 4,
    "title": "Auth Middleware",
    "repo_url": "https://github.com/octocat/Hello-World",
    "summary": "Implemented token verification middleware.",
    "status": "Pending",
    "feedback": null,
    "created_at": "2026-12-07 14:30:00",
    "updated_at": "2026-12-07 14:30:00"
  }
}
```

**Validation Error Response (`400 Bad Request`):**
```json
{
  "success": false,
  "message": "Please enter a valid public GitHub repository URL (e.g. https://github.com/owner/repository)",
  "error": "Please enter a valid public GitHub repository URL (e.g. https://github.com/owner/repository)"
}
```

---

### 2. List Submissions — `GET /api/submissions`

Retrieves all submissions ordered by most recently updated first (supports optional `?status=Pending|Approved|Changes%20Requested`).

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "count": 1,
  "submissions": [
    {
      "id": 4,
      "title": "Auth Middleware",
      "repo_url": "https://github.com/octocat/Hello-World",
      "summary": "Implemented token verification middleware.",
      "status": "Pending",
      "feedback": null,
      "created_at": "2026-12-07 14:30:00",
      "updated_at": "2026-12-07 14:30:00"
    }
  ]
}
```

---

### 3. Review Submission — `PATCH /api/submissions/:id/review`

Updates the submission `status` (`"Approved"` or `"Changes Requested"`) and `feedback`. Feedback is **required** when `status` is `"Changes Requested"` and optional when `"Approved"`.

**Request Body (`Changes Requested`):**
```json
{
  "status": "Changes Requested",
  "feedback": "Add unit tests for expired JWT tokens."
}
```

**Success Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Submission marked as Changes Requested",
  "submission": {
    "id": 4,
    "title": "Auth Middleware",
    "repo_url": "https://github.com/octocat/Hello-World",
    "summary": "Implemented token verification middleware.",
    "status": "Changes Requested",
    "feedback": "Add unit tests for expired JWT tokens.",
    "created_at": "2026-12-07 14:30:00",
    "updated_at": "2026-12-07 14:35:00"
  }
}
```

## Database Initialization & Persistence

- On server startup, `database/db.js` automatically connects to `database/submissions.db` (or `process.env.DB_PATH` if set), enables SQLite WAL mode, and runs `CREATE TABLE IF NOT EXISTS submissions (...)`.
- If `submissions` has `0` rows, `database/db.js` inserts 3 demo records inside a single transaction; subsequent restarts preserve all existing data without duplicating demo rows.
- `database/*.db*` files (`.db`, `.db-wal`, `.db-shm`) are excluded from Git via `.gitignore`.

## Testing Instructions

### Automated Test Suite

Run all automated API, validation, and server-restart persistence checks:

```bash
npm test
```

The test runner starts `server.js` with an isolated temporary SQLite database (`DB_PATH`), verifies automatic database creation and initial demo seeding, tests all 3 REST endpoints and HTTP `400`/`404` edge cases, restarts the server to confirm SQLite persistence without duplicate seeding, and cleans up the temporary directory.

### Manual cURL Testing

1. **Create a valid submission (`201`):**
   ```bash
   curl -X POST http://localhost:5000/api/submissions \
     -H "Content-Type: application/json" \
     -d '{"title":"Rate Limiter","repoUrl":"https://github.com/octocat/Hello-World","summary":"Added Redis token bucket limiter."}'
   ```
2. **Test invalid GitHub URL rejection (`400`):**
   ```bash
   curl -X POST http://localhost:5000/api/submissions \
     -H "Content-Type: application/json" \
     -d '{"title":"Bad URL","repoUrl":"https://gitlab.com/octocat/Hello-World","summary":"Invalid host."}'
   ```
3. **Test `Changes Requested` without feedback (`400`):**
   ```bash
   curl -X PATCH http://localhost:5000/api/submissions/1/review \
     -H "Content-Type: application/json" \
     -d '{"status":"Changes Requested","feedback":"   "}'
   ```
4. **Test `Changes Requested` with feedback (`200`):**
   ```bash
   curl -X PATCH http://localhost:5000/api/submissions/1/review \
     -H "Content-Type: application/json" \
     -d '{"status":"Changes Requested","feedback":"Add integration tests for 429 responses."}'
   ```
5. **Test `Approved` workflow without feedback (`200`):**
   ```bash
   curl -X PATCH http://localhost:5000/api/submissions/1/review \
     -H "Content-Type: application/json" \
     -d '{"status":"Approved"}'
   ```
6. **Verify persistence across server restart:** Press `Ctrl+C` to stop `npm start`, run `npm start` again, and fetch `GET http://localhost:5000/api/submissions` (or refresh `http://localhost:5000`) to confirm your updated submissions remain intact.

### Manual Browser UI Walkthrough

1. Open `http://localhost:5000` — confirm the **Developer Screen** and **Reviewer Screen** tabs display the seeded submissions.
2. On **Developer Screen**, submit a new deliverable with a valid `https://github.com/<owner>/<repo>` URL and confirm it appears in **Recent Deliverables** as `Pending`.
3. Switch to **Reviewer Screen**, select `Changes Requested` with an empty comment, click **Save Review** (confirm validation blocks it), then enter a comment and save (confirm badge & feedback update).
4. On another submission, select `Approved` with an empty comment and click **Save Review** (confirm it saves cleanly as `Approved`).
5. Restart the server (`Ctrl+C`, then `npm start`) and reload the browser to confirm all changes persisted in SQLite.

See [TEST_LOG.md](TEST_LOG.md) for full test execution records and bug inspection notes.
