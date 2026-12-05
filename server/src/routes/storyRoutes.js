import express from "express";
import { protect } from "../middleware/authmiddleware.js";

import {
  createStory,
  getStories,
  viewStory,
  interactWithStory,
  addCloseFriend,
  getCloseFriends,
  removeCloseFriend,
  createHighlight,
  getHighlights,
  updateHighlight,
  deleteHighlight,
  addStoryToHighlight,
  removeStoryFromHighlight,
  deleteStory,
} from "../controllers/storyController.js";

import {
  getStoryAnalytics,
  getStoryViewers,
  getStoryReplies,
  getStoryViewTimeline,
} from "../controllers/storyAnalyticsController.js";

import storyUpload from "../middleware/storyUploadMiddleware.js";

const router = express.Router();

// Create a story with multiple images/videos
router.post("/", protect, storyUpload.array("media", 10), createStory);

// Get stories visible to the logged-in user
router.get("/", protect, getStories);

// Record a story view
router.post("/:storyId/view", protect, viewStory);

// Send a reaction or reply
router.post("/:storyId/interact", protect, interactWithStory);

// Add a user to Close Friends
router.post("/close-friends/:friendId", protect, addCloseFriend);

// Remove a user from Close Friends
router.delete("/close-friends/:friendId", protect, removeCloseFriend);

// Get my Close Friends list
router.get("/close-friends", protect, getCloseFriends);

// Create a highlight
router.post("/highlights", protect, createHighlight);

// Get my highlights
router.get("/highlights", protect, getHighlights);

// Update a highlight
router.put("/highlights/:highlightId", protect, updateHighlight);

// Delete a highlight
router.delete("/highlights/:highlightId", protect, deleteHighlight);

// Add a story to a highlight
router.post(
  "/highlights/:highlightId/stories/:storyId",
  protect,
  addStoryToHighlight,
);

// Remove a story from a highlight
router.delete(
  "/highlights/:highlightId/stories/:storyId",
  protect,
  removeStoryFromHighlight,
);

// Delete a story
router.delete("/:storyId", protect, deleteStory);

// Get story analytics
router.get("/:storyId/analytics", protect, getStoryAnalytics);

// Get story viewers
router.get("/:storyId/viewers", protect, getStoryViewers);

// Get story replies
router.get("/:storyId/replies", protect, getStoryReplies);

// Get story view timeline
router.get("/:storyId/timeline", protect, getStoryViewTimeline);

export default router;
