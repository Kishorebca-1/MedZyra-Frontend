const express = require("express");
const { authenticateToken } = require("../middleware/auth.middleware");
const {
    getPatientTimeline,
    resolveDoctorCode,
    grantDoctorAccess,
    getPatientQueueStatus
} = require("../controllers/patient.controller");

const router = express.Router();

router.get("/timeline", authenticateToken, getPatientTimeline);
router.get("/summary", authenticateToken, getPatientTimeline);
router.get("/doctors/:code", authenticateToken, resolveDoctorCode);
router.post("/shares", authenticateToken, grantDoctorAccess);
router.get("/queue-status", authenticateToken, getPatientQueueStatus);

module.exports = router;
