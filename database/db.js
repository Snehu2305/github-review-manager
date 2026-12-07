const Database = require("better-sqlite3");
const path = require("path");

// Create database connection
const dbPath = path.join(__dirname, "submissions.db");
const db = new Database(dbPath);
db.pragma("journal_mode = WAL");

// Create submissions table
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

// Seed local demo data once when the table is empty
const { count } = db.prepare("SELECT COUNT(*) AS count FROM submissions").get();

if (count === 0) {
    const demoSubmissions = [
        {
            title: "Auth Token Refresh Service",
            repo_url: "https://github.com/acme-remote/auth-token-service",
            summary: "Added sliding-window JWT refresh rotation and unit tests for expired session edge cases.",
            status: "Pending",
            feedback: null
        },
        {
            title: "Billing Webhook Retry Worker",
            repo_url: "https://github.com/acme-remote/billing-webhook-worker",
            summary: "Implemented exponential backoff queue for Stripe invoice webhook failures.",
            status: "Changes Requested",
            feedback: "Please add idempotency key checks before enqueueing retries and document the max backoff window in README."
        },
        {
            title: "Realtime Presence Sidebar",
            repo_url: "https://github.com/acme-remote/presence-sidebar",
            summary: "Built active-collaborator indicator using WebSocket heartbeat events with graceful reconnect.",
            status: "Approved",
            feedback: "Clean WebSocket cleanup on unmount and well-tested fallback behavior."
        },
        {
            title: "Audit Log CSV Export API",
            repo_url: "https://github.com/acme-remote/audit-csv-export",
            summary: "Streams large workspace audit logs as chunked CSV responses to prevent worker memory spikes.",
            status: "Pending",
            feedback: null
        }
    ];

    const insertDemo = db.prepare(`
        INSERT INTO submissions (title, repo_url, summary, status, feedback)
        VALUES (@title, @repo_url, @summary, @status, @feedback)
    `);

    const seedTransaction = db.transaction((items) => {
        for (const item of items) {
            insertDemo.run(item);
        }
    });

    seedTransaction(demoSubmissions);
}

console.log("SQLite database connected successfully!");

module.exports = db;
