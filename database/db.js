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

console.log("SQLite database connected successfully!");

module.exports = db;
