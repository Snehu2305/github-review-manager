const db = require("../database/db");
const {
    parseGithubRepoUrl,
    validateSubmission,
    validateReview
} = require("../validators/submissionValidator");

const ALLOWED_STATUS_FILTERS = new Set(["Pending", "Approved", "Changes Requested"]);
const POSITIVE_INT_REGEX = /^[1-9]\d*$/;

const createSubmission = (req, res) => {
    try {
        const error = validateSubmission(req.body);

        if (error) {
            return res.status(400).json({
                success: false,
                message: error,
                error
            });
        }

        const { title, repoUrl, summary } = req.body;
        const normalizedUrl = parseGithubRepoUrl(repoUrl);

        // Insert into database with initial Pending status
        const result = db.prepare(`
            INSERT INTO submissions (title, repo_url, summary, status)
            VALUES (?, ?, ?, 'Pending')
        `).run(title.trim(), normalizedUrl, summary.trim());

        // Fetch newly created submission
        const submission = db.prepare(`
            SELECT * FROM submissions WHERE id = ?
        `).get(result.lastInsertRowid);

        return res.status(201).json({
            success: true,
            message: "Submission created successfully",
            submission
        });
    } catch (error) {
        console.error("Create submission error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const listSubmissions = (req, res) => {
    try {
        const statusFilter = typeof req.query.status === "string" ? req.query.status.trim() : "";

        if (statusFilter && !ALLOWED_STATUS_FILTERS.has(statusFilter)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status filter"
            });
        }

        const submissions = statusFilter
            ? db.prepare(`
                SELECT * FROM submissions
                WHERE status = ?
                ORDER BY datetime(updated_at) DESC, id DESC
            `).all(statusFilter)
            : db.prepare(`
                SELECT * FROM submissions
                ORDER BY datetime(updated_at) DESC, id DESC
            `).all();

        return res.status(200).json({
            success: true,
            count: submissions.length,
            submissions
        });
    } catch (error) {
        console.error("List submissions error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const reviewSubmission = (req, res) => {
    try {
        if (!POSITIVE_INT_REGEX.test(String(req.params.id || ""))) {
            const msg = "Invalid submission ID";
            return res.status(400).json({
                success: false,
                message: msg,
                error: msg
            });
        }

        const id = Number(req.params.id);

        const existing = db.prepare(`
            SELECT * FROM submissions WHERE id = ?
        `).get(id);

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Submission not found"
            });
        }

        const error = validateReview(req.body);

        if (error) {
            return res.status(400).json({
                success: false,
                message: error,
                error
            });
        }

        const { status, feedback } = req.body;
        const normalizedFeedback = typeof feedback === "string" && feedback.trim()
            ? feedback.trim()
            : null;

        db.prepare(`
            UPDATE submissions
            SET status = ?, feedback = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `).run(status, normalizedFeedback, id);

        const submission = db.prepare(`
            SELECT * FROM submissions WHERE id = ?
        `).get(id);

        return res.status(200).json({
            success: true,
            message: `Submission marked as ${status}`,
            submission
        });
    } catch (error) {
        console.error("Review submission error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

module.exports = {
    createSubmission,
    listSubmissions,
    reviewSubmission
};
