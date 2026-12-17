import express from "express";
import { protect } from "../middleware/authmiddleware.js";
import {
  cancelScheduledPost,
  createScheduledPost,
  getMyScheduledPosts,
  updateScheduledPost,
} from "../controllers/scheduledPostController.js";

const router = express.Router();

router.use(protect);

router.get("/", getMyScheduledPosts);
router.post("/", createScheduledPost);
router.patch("/:id", updateScheduledPost);
router.delete("/:id", cancelScheduledPost);

export default router;
