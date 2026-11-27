const express = require("express");

const router = express.Router();

const {
    register,
    login,
    forgotPassword,
    resetPassword,
    googleLogin,
    getGoogleAuthConfig,
    getCurrentUser
} = require("../controllers/auth.controller");

const {
    sendOTP,
    verifyOTP
} = require("../controllers/otp.controller");

const { authenticateToken } = require("../middleware/auth.middleware");

/* =========================================================
   AUTHENTICATION ROUTES
========================================================= */

router.post("/register", register);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);
router.post("/google", googleLogin);
router.get("/google/config", getGoogleAuthConfig);
router.get("/me", authenticateToken, getCurrentUser);

router.post("/send-otp", sendOTP);
router.post("/verify-otp", verifyOTP);

module.exports = router;
