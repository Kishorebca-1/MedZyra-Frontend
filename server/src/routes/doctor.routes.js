const express = require("express");
const { authenticateToken } = require("../middleware/auth.middleware");
const {
    getDoctorShares,
    startDoctorConsultation,
    endDoctorConsultation,
} = require("../controllers/patient.controller");

const router = express.Router();
router.get("/shares", authenticateToken, getDoctorShares);
router.post("/shares/:shareId/start", authenticateToken, startDoctorConsultation);
router.post("/shares/:shareId/end", authenticateToken, endDoctorConsultation);

module.exports = router;
