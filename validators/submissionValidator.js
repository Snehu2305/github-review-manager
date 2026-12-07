const ALLOWED_REVIEW_STATUSES = new Set(["Approved", "Changes Requested"]);

function validateSubmission(data) {
    if (!data || typeof data !== "object") {
        return "Request body must be a JSON object";
    }

    const { title, repoUrl, summary } = data;

    if (typeof title !== "string" || !title.trim()) {
        return "Project title is required";
    }

    if (title.trim().length > 120) {
        return "Project title must be 120 characters or fewer";
    }

    if (typeof repoUrl !== "string" || !repoUrl.trim()) {
        return "GitHub repository URL is required";
    }

    if (typeof summary !== "string" || !summary.trim()) {
        return "Project summary is required";
    }

    if (summary.trim().length > 500) {
        return "Project summary must be 500 characters or fewer";
    }

    try {
        const url = new URL(repoUrl.trim());

        if (
            url.protocol !== "https:" ||
            url.hostname.toLowerCase() !== "github.com" ||
            !/^\/[^/]+\/[^/]+\/?$/.test(url.pathname)
        ) {
            return "Please enter a valid GitHub repository URL (e.g. https://github.com/org/repo)";
        }
    } catch {
        return "Invalid GitHub repository URL";
    }

    return null;
}

function validateReview(data) {
    if (!data || typeof data !== "object") {
        return "Request body must be a JSON object";
    }

    const { status, feedback } = data;

    if (typeof status !== "string" || !ALLOWED_REVIEW_STATUSES.has(status)) {
        return "Review status must be either 'Approved' or 'Changes Requested'";
    }

    if (feedback !== undefined && feedback !== null && typeof feedback !== "string") {
        return "Feedback comment must be text";
    }

    const trimmedFeedback = typeof feedback === "string" ? feedback.trim() : "";

    if (status === "Changes Requested" && !trimmedFeedback) {
        return "A feedback comment is required when requesting changes";
    }

    if (trimmedFeedback.length > 1000) {
        return "Feedback comment must be 1000 characters or fewer";
    }

    return null;
}

module.exports = { validateSubmission, validateReview };
