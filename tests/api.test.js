const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const TEST_PORT = "5057";
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const TEMP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "grm-test-"));
const TEST_DB_PATH = path.join(TEMP_DIR, "submissions.db");

function startServer() {
    return new Promise((resolve, reject) => {
        const proc = spawn(process.execPath, ["server.js"], {
            cwd: path.resolve(__dirname, ".."),
            env: {
                ...process.env,
                PORT: TEST_PORT,
                DB_PATH: TEST_DB_PATH
            },
            stdio: ["ignore", "pipe", "pipe"]
        });

        let stdout = "";
        let stderr = "";

        proc.stdout.on("data", (chunk) => {
            stdout += chunk.toString();
            if (stdout.includes("Server running at")) {
                resolve(proc);
            }
        });

        proc.stderr.on("data", (chunk) => {
            stderr += chunk.toString();
        });

        proc.on("exit", (code) => {
            if (!stdout.includes("Server running at")) {
                reject(new Error(`Server exited early (${code}): ${stderr}`));
            }
        });
    });
}

async function stopServer(proc) {
    if (!proc || proc.killed) return;
    await new Promise((resolve) => {
        proc.once("exit", resolve);
        proc.kill();
    });
}

async function requestJson(route, options = {}) {
    const res = await fetch(`${BASE_URL}${route}`, options);
    const body = await res.json();
    return { status: res.status, body };
}

(async () => {
    let serverProc;
    try {
        // Verify database file does not exist prior to first startup
        assert.equal(fs.existsSync(TEST_DB_PATH), false);
        serverProc = await startServer();
        assert.equal(fs.existsSync(TEST_DB_PATH), true, "SQLite DB should auto-create on startup");

        // TC-00: Initial list contains 3 seeded demo records
        const initialList = await requestJson("/api/submissions");
        assert.equal(initialList.status, 200);
        assert.equal(initialList.body.success, true);
        assert.equal(initialList.body.count, 3);
        assert.equal(initialList.body.submissions.length, 3);
        console.log("PASS TC-00: Automatic SQLite initialization and demo seeding (count = 3)");

        // TC-01: Valid project submission -> HTTP 201 and Pending status
        const validCreate = await requestJson("/api/submissions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                title: "Auth Middleware",
                repoUrl: "https://github.com/octocat/Hello-World/",
                summary: "Implemented token verification middleware."
            })
        });
        assert.equal(validCreate.status, 201);
        assert.equal(validCreate.body.success, true);
        assert.equal(validCreate.body.submission.status, "Pending");
        assert.equal(validCreate.body.submission.repo_url, "https://github.com/octocat/Hello-World");
        const createdId = validCreate.body.submission.id;
        console.log("PASS TC-01: Valid project submission (HTTP 201, Pending)");

        // TC-02: Invalid GitHub repository URL -> HTTP 400 validation error
        const invalidUrlPayloads = [
            { title: "Bad Domain", repoUrl: "https://gitlab.com/octocat/Hello-World", summary: "Wrong host." },
            { title: "Malformed URL", repoUrl: "not-a-valid-url", summary: "Malformed." },
            { title: "Empty URL", repoUrl: "   ", summary: "Blank." },
            { title: "Query Param URL", repoUrl: "https://github.com/octocat/Hello-World?tab=readme", summary: "Has query." },
            { title: "Subpath URL", repoUrl: "https://github.com/octocat/Hello-World/tree/main", summary: "Not repo root." }
        ];
        for (const payload of invalidUrlPayloads) {
            const res = await requestJson("/api/submissions", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });
            assert.equal(res.status, 400, `Expected 400 for ${payload.title}`);
            assert.equal(res.body.success, false);
            assert.ok(res.body.error && res.body.message);
        }
        console.log("PASS TC-02: Invalid GitHub repository URLs rejected (HTTP 400)");

        // TC-03: Changes Requested without feedback -> HTTP 400 validation error
        const missingFeedback = await requestJson(`/api/submissions/${createdId}/review`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "Changes Requested", feedback: "   " })
        });
        assert.equal(missingFeedback.status, 400);
        assert.equal(missingFeedback.body.success, false);
        assert.match(missingFeedback.body.message, /feedback comment is required/i);
        console.log("PASS TC-03: Changes Requested without feedback rejected (HTTP 400)");

        // TC-04: Valid Changes Requested review with feedback -> HTTP 200
        const validReview = await requestJson(`/api/submissions/${createdId}/review`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                status: "Changes Requested",
                feedback: "Add unit tests for expired JWT tokens."
            })
        });
        assert.equal(validReview.status, 200);
        assert.equal(validReview.body.success, true);
        assert.equal(validReview.body.submission.status, "Changes Requested");
        assert.equal(validReview.body.submission.feedback, "Add unit tests for expired JWT tokens.");
        console.log("PASS TC-04: Valid Changes Requested review updated (HTTP 200)");

        // TC-05: Successful approval save with optional feedback -> HTTP 200
        const pendingDemo = initialList.body.submissions.find((s) => s.status === "Pending");
        assert.ok(pendingDemo);
        const approvedReview = await requestJson(`/api/submissions/${pendingDemo.id}/review`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "Approved" })
        });
        assert.equal(approvedReview.status, 200);
        assert.equal(approvedReview.body.submission.status, "Approved");
        assert.equal(approvedReview.body.submission.feedback, null);
        console.log("PASS TC-05: Successful approval save with optional feedback (HTTP 200)");

        // TC-06: Invalid submission ID, unknown ID, and unknown API route
        const badIdRes = await requestJson("/api/submissions/1e2/review", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "Approved" })
        });
        assert.equal(badIdRes.status, 400);

        const notFoundRes = await requestJson("/api/submissions/99999/review", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "Approved" })
        });
        assert.equal(notFoundRes.status, 404);

        const unknownApiRes = await requestJson("/api/unknown");
        assert.equal(unknownApiRes.status, 404);
        assert.equal(unknownApiRes.body.success, false);
        console.log("PASS TC-06: Error handling for invalid ID, 404 resource, and 404 API route");

        // TC-07: SQLite persistence across server restart (no duplicate seeding)
        await stopServer(serverProc);
        serverProc = await startServer();

        const listAfterRestart = await requestJson("/api/submissions");
        assert.equal(listAfterRestart.status, 200);
        assert.equal(listAfterRestart.body.count, 4);
        assert.equal(listAfterRestart.body.submissions.length, 4);

        const persistedCreated = listAfterRestart.body.submissions.find((s) => s.id === createdId);
        assert.ok(persistedCreated);
        assert.equal(persistedCreated.status, "Changes Requested");
        assert.equal(persistedCreated.feedback, "Add unit tests for expired JWT tokens.");

        const persistedApproved = listAfterRestart.body.submissions.find((s) => s.id === pendingDemo.id);
        assert.ok(persistedApproved);
        assert.equal(persistedApproved.status, "Approved");
        console.log("PASS TC-07: SQLite persistence verified across server restart (no duplicate seeding)");

        console.log("\nALL AUTOMATED TESTS PASSED");
    } finally {
        await stopServer(serverProc);
        fs.rmSync(TEMP_DIR, { recursive: true, force: true });
    }
})();
