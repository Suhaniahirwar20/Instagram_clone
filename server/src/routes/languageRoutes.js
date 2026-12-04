import express from "express";
import { protect } from "../middleware/authmiddleware.js";
import {
  requestLanguageOtp,
  verifyLanguageOtp,
  resendLanguageOtp,
} from "../controllers/languageController.js";

const router = express.Router();

router.post("/request-otp", protect, requestLanguageOtp);
router.post("/verify-otp", protect, verifyLanguageOtp);
router.post("/resend-otp", protect, resendLanguageOtp);

export default router;
