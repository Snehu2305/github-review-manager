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

console.log("SQLite database connected successfully!");

module.exports = db;
