import { Router } from "express";
import { protect } from "../middleware/authmiddleware.js";
import { requireAdmin } from "../middleware/adminMiddleware.js";
import {
  getOverview,
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  getPosts,
  updatePost,
  deletePost,
  getStories,
  updateStory,
  deleteStory,
  getComments,
  updateComment,
  deleteComment,
  getSubscriptions,
  createOrAssignSubscription,
  updateSubscription,
  getReports,
  updateReport,
  deleteReport,
  getScheduledPosts,
  cancelScheduledPost,
  getAuditLogs,
} from "../controllers/adminController.js";

const router = Router();
router.use(protect, requireAdmin);

// Overview
router.get("/overview", getOverview);

// Users
router.get("/users", getUsers);
router.post("/users", createUser);
router.patch("/users/:id", updateUser);
router.delete("/users/:id", deleteUser);

// Posts
router.get("/posts", getPosts);
router.patch("/posts/:id", updatePost);
router.delete("/posts/:id", deletePost);

// Stories
router.get("/stories", getStories);
router.patch("/stories/:id", updateStory);
router.delete("/stories/:id", deleteStory);

// Comments
router.get("/comments", getComments);
router.patch("/comments/:id", updateComment);
router.delete("/comments/:id", deleteComment);

// Subscriptions
router.get("/subscriptions", getSubscriptions);
router.post("/subscriptions", createOrAssignSubscription);
router.patch("/subscriptions/:id", updateSubscription);

// Reports
router.get("/reports", getReports);
router.patch("/reports/:id", updateReport);
router.delete("/reports/:id", deleteReport);

// Scheduled Posts
router.get("/scheduled-posts", getScheduledPosts);
router.patch("/scheduled-posts/:id/cancel", cancelScheduledPost);
router.delete("/scheduled-posts/:id", cancelScheduledPost);

// Audit Logs
router.get("/audit-logs", getAuditLogs);

export default router;