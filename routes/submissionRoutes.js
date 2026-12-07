const express = require("express");
const router = express.Router();

const {
    createSubmission,
    listSubmissions,
    reviewSubmission
} = require("../controllers/submissionController");

// GET: List submissions
router.get("/", listSubmissions);

// POST: Create submission
router.post("/", createSubmission);

// PATCH: Review submission
router.patch("/:id/review", reviewSubmission);

module.exports = router;
