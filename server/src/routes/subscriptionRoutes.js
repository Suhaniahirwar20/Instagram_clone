import express from "express";
import { protect } from "../middleware/authmiddleware.js";
import { enforcePaymentWindowIST } from "../middleware/paymentWindow.js";
import {
  cancelSubscription,
  createCheckout,
  getMySubscription,
  getPlans,
  logPaymentFailure,
  verifyPayment,
} from "../controllers/subscriptionController.js";

const router = express.Router();

router.get("/plans", protect, getPlans);
router.get("/me", protect, getMySubscription);
router.post("/create-order", protect, enforcePaymentWindowIST, createCheckout);
router.post("/verify", protect, verifyPayment);
router.post("/log-failure", protect, logPaymentFailure);
router.post("/cancel", protect, cancelSubscription);

export default router;
