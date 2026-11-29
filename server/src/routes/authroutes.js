import express from "express";

const router = express.Router();

import {
  register,
  login,
  logout,
  me,
  getProfileByUsername,
  verifyOtp,
  resendOtp,
  refreshAccessToken,
  getLoginHistory
} from "../controllers/authController.js";
import { protect } from "../middleware/authmiddleware.js";

router.post("/register", register);
router.post("/login", login);
router.post("/verify-otp", verifyOtp);
router.post("/resend-otp", resendOtp);
router.post("/logout", protect, logout);
router.get("/me", protect, me);
router.get("/login-history", protect, getLoginHistory);
router.get("/:username", protect, getProfileByUsername);
router.post("/refresh", refreshAccessToken);

export default router;
