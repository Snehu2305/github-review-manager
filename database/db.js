const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

// Allow overriding DB path (e.g. isolated test runs) while defaulting to database/submissions.db
const dbPath = process.env.DB_PATH
    ? path.resolve(process.env.DB_PATH)
    : path.join(__dirname, "submissions.db");

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

// Create database connection
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

// Create submissions table automatically on startup
db.exec(`
    CREATE TABLE IF NOT EXISTS submissions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        repo_url TEXT NOT NULL,
        summary TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'Pending',
        feedback TEXT DEFAULT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
`);

// Seed default demo data once when the table is empty
const { count } = db.prepare("SELECT COUNT(*) AS count FROM submissions").get();

if (count === 0) {
    const demoSubmissions = [
        {
            title: "Auth Token Refresh Service",
            repo_url: "https://github.com/acme-team/auth-token-service",
            summary: "Added sliding-window JWT refresh rotation and unit tests for expired session edge cases.",
            status: "Pending",
            feedback: null
        },
        {
            title: "Billing Webhook Retry Worker",
            repo_url: "https://github.com/acme-team/billing-webhook-worker",
            summary: "Implemented exponential backoff queue for invoice webhook failures.",
            status: "Changes Requested",
            feedback: "Please add idempotency key checks before enqueueing retries and document max backoff limits."
        },
        {
            title: "Realtime Presence Indicator",
            repo_url: "https://github.com/acme-team/realtime-presence",
            summary: "Built active-collaborator status indicator using WebSocket heartbeat events.",
            status: "Approved",
            feedback: "Clean connection cleanup on unmount and solid fallback handling."
        }
    ];

    const insertDemo = db.prepare(`
        INSERT INTO submissions (title, repo_url, summary, status, feedback)
        VALUES (@title, @repo_url, @summary, @status, @feedback)
    `);

    const seedOnce = db.transaction((items) => {
        for (const item of items) {
            insertDemo.run(item);
        }
    });

    seedOnce(demoSubmissions);
}

console.log("SQLite database connected successfully!");

module.exports = db;
