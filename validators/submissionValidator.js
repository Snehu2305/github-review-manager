const ALLOWED_REVIEW_STATUSES = new Set(["Approved", "Changes Requested"]);
const GITHUB_OWNER_REGEX = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const GITHUB_REPO_REGEX = /^[A-Za-z0-9._-]{1,100}$/;

function parseGithubRepoUrl(rawUrl) {
    if (typeof rawUrl !== "string" || !rawUrl.trim()) {
        return null;
    }

    try {
        const url = new URL(rawUrl.trim());
        const hostname = url.hostname.toLowerCase();

        if (url.protocol !== "https:") return null;
        if (hostname !== "github.com" && hostname !== "www.github.com") return null;
        if (url.username || url.password || url.search || url.hash) return null;

        const segments = url.pathname.replace(/\/+$/, "").split("/").filter(Boolean);
        if (segments.length !== 2) return null;

        const [owner, repo] = segments;
        if (!GITHUB_OWNER_REGEX.test(owner)) return null;
        if (!GITHUB_REPO_REGEX.test(repo) || repo === "." || repo === "..") return null;

        return `https://github.com/${owner}/${repo}`;
    } catch {
        return null;
    }
}

function isPlainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function validateSubmission(data) {
    if (!isPlainObject(data)) {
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

    if (!parseGithubRepoUrl(repoUrl)) {
        return "Please enter a valid public GitHub repository URL (e.g. https://github.com/owner/repository)";
    }

    if (typeof summary !== "string" || !summary.trim()) {
        return "Project summary is required";
    }

    if (summary.trim().length > 500) {
        return "Project summary must be 500 characters or fewer";
    }

    return null;
}

function validateReview(data) {
    if (!isPlainObject(data)) {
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

module.exports = {
    parseGithubRepoUrl,
    validateSubmission,
    validateReview
};
