const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/auth.routes");
const healthInterviewRoutes = require("./routes/healthInterview.routes");
const healthAIRoutes = require("./routes/healthAI.routes");
const documentRoutes = require("./routes/document.routes");
const patientRoutes = require("./routes/patient.routes");
const doctorRoutes = require("./routes/doctor.routes");

const app = express();
const frontendOrigin = (process.env.FRONTEND_URL || "http://localhost:5173").trim();

app.use(cors({ origin: frontendOrigin, credentials: true }));
app.use(express.json({ limit: "1mb" }));

app.use("/api/auth", authRoutes);
app.use("/api/health-interview", healthInterviewRoutes);
app.use("/api/health-ai", healthAIRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/patient", patientRoutes);
app.use("/api/doctor", doctorRoutes);

app.get("/health", (_req, res) => {
    res.json({ success: true, status: "ok" });
});

module.exports = app;
