import express from "express";
import { protect } from "../middleware/authmiddleware.js";

import {
  createStory,
  getStories,
  viewStory,
  interactWithStory,
  addCloseFriend,
  getCloseFriends,
  searchCloseFriendCandidates,
  removeCloseFriend,
  getArchivedStories,
  deleteStoryMediaSlide,
} from "../controllers/storyController.js";

import {
  createHighlight,
  getHighlights,
  updateHighlight,
  deleteHighlight,
  addStoryToHighlight,
  removeStoryFromHighlight,
} from "../controllers/storyHighlightController.js";

import {
  getStoryAnalytics,
  getStoryViewers,
  getStoryReplies,
  getStoryViewTimeline,
} from "../controllers/storyAnalyticsController.js";

import storyUpload from "../middleware/storyUploadMiddleware.js";

const router = express.Router();

// ========================================
// STORIES
// ========================================

// Create a story
router.post("/", protect, storyUpload.array("media", 10), createStory);

// Get stories visible to the logged-in user
router.get("/", protect, getStories);

// ========================================
// CLOSE FRIENDS
// ========================================

router.post("/close-friends/:friendId", protect, addCloseFriend);

router.delete("/close-friends/:friendId", protect, removeCloseFriend);

router.get("/close-friends/search", protect, searchCloseFriendCandidates);

router.get("/close-friends", protect, getCloseFriends);

// ========================================
// STORY HIGHLIGHTS
// ========================================

router.post("/highlights", protect, createHighlight);

router.get("/highlights", protect, getHighlights);

router.put("/highlights/:highlightId", protect, updateHighlight);

router.delete("/highlights/:highlightId", protect, deleteHighlight);

router.post(
  "/highlights/:highlightId/stories/:storyId",
  protect,
  addStoryToHighlight,
);

router.delete(
  "/highlights/:highlightId/stories/:storyId",
  protect,
  removeStoryFromHighlight,
);

// ========================================
// STORY INTERACTIONS
// ========================================

// Record a view for a particular media slide
router.post("/:storyId/view", protect, viewStory);

// Send a reaction or reply to a particular media slide
router.post("/:storyId/interact", protect, interactWithStory);

router.get("/archived", protect, getArchivedStories);

router.delete("/:storyId/media/:mediaId", protect, deleteStoryMediaSlide);

// ========================================
// STORY ANALYTICS
// ========================================

router.get("/:storyId/analytics", protect, getStoryAnalytics);

router.get("/:storyId/viewers", protect, getStoryViewers);

router.get("/:storyId/replies", protect, getStoryReplies);

router.get("/:storyId/timeline", protect, getStoryViewTimeline);

export default router;
