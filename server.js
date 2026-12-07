
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const path = require("path");
require("./database/db");
const submissionRoutes = require("./routes/submissionRoutes");

dotenv.config();

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use("/api/submissions", submissionRoutes);

// Serve frontend files
app.use(express.static(path.join(__dirname, "public")));

// Test route
app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "GitHub Review Manager API is running!"
    });
});

// Return JSON 404 for unknown API routes
app.use("/api", (req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found"
    });
});

// Return JSON errors for malformed payloads or unhandled API errors
app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).json({
            success: false,
            message: "Invalid JSON request body"
        });
    }
    console.error("Unhandled server error:", err);
    return res.status(500).json({
        success: false,
        message: "Internal server error"
    });
});

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
