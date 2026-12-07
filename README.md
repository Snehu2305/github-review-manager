# GitHub Submission & Review Manager

A full-stack web application that gives remote software teams a single workspace to submit GitHub repository deliverables and track review status (`Pending`, `Approved`, or `Changes Requested`) without losing links in chat.

## Main Features

- **Developer Screen**: Submit a project title, public GitHub repository URL, and short summary. Inputs are validated on both client and server, and every new submission is saved with status `Pending`.
- **Deliverables Tracker**: View submitted repositories with live status badges, timestamps, and reviewer feedback.
- **Reviewer Screen**: Filter submissions by search query or status, choose `Approved` or `Changes Requested`, enforce a mandatory feedback comment when requesting changes (optional when approving), and update records immediately.
- **Persistent SQLite Storage**: Automatically initializes a single `submissions` table on server startup so submissions and reviews persist across server restarts.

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
│   └── db.js                     # SQLite connection & automatic schema initialization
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

- **Node.js** v18+ (includes built-in `fetch` used by the test suite; tested on Node.js v24)
- **npm** (bundled with Node.js)

## Installation & Setup

1. Clone the repository and move into the project directory:
   ```bash
   git clone https://github.com/Snehu2305/github-review-manager.git
   cd github-review-manager
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. *(Optional)* Create a `.env` file if you want to override the default port (`5000`):
   ```env
   PORT=5000
   ```

## Required npm Commands

- `npm start` — Start the production server (`node server.js`)
- `npm run dev` — Start the development server with auto-reload (`nodemon server.js`)
- `npm test` — Run the automated API, validation, and SQLite persistence test suite (`node tests/api.test.js`)

## Starting & Accessing the Application

Start the development server:

```bash
npm run dev
```

Or run directly:

```bash
npm start
```

Open your browser at:

```text
http://localhost:5000
```

## REST API Endpoints

All submission endpoints are mounted under `/api/submissions`.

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
    "id": 1,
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
  "message": "Please enter a valid public GitHub repository URL (e.g. https://github.com/owner/repository)"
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
      "id": 1,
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

**Request Body:**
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
    "id": 1,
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

- On server startup, `database/db.js` automatically connects to `database/submissions.db` (or `process.env.DB_PATH` if provided), enables SQLite WAL mode, and executes `CREATE TABLE IF NOT EXISTS submissions (...)`.
- No manual database setup or migration scripts are required.
- Existing records are preserved across server restarts.
- `database/*.db*` files (including `-wal` and `-shm`) are excluded from Git via `.gitignore`.

## Testing

Run the automated test suite:

```bash
npm test
```

The test runner spawns `server.js` against an isolated temporary SQLite database in the OS temp directory (`DB_PATH`), verifies automatic database creation, tests all three REST endpoints and validation rules, verifies persistence across a server restart, and cleans up the temporary directory afterward. See [TEST_LOG.md](TEST_LOG.md) for detailed test cases and results.
