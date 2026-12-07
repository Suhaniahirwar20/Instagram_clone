import express from "express";
import {
  requestPhoneOtp,
  verifyPhoneOtp,
} from "../controllers/contactController.js";
import { protect } from "../middleware/authmiddleware.js";

const router = express.Router();

router.post("/request-phone-otp", protect, requestPhoneOtp);
router.post("/verify-phone-otp", protect, verifyPhoneOtp);

export default router;

