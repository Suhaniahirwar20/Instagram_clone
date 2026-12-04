import express from "express";

import {
  updateProfile,
  getProfileByUsername,
} from "../controllers/profileController.js";

import { protect } from "../middleware/authmiddleware.js";

const router = express.Router();

// Update the logged-in user's profile
router.put("/update", protect, updateProfile);

// Get a user's profile using their username
router.get("/:username", protect, getProfileByUsername);

export default router;
