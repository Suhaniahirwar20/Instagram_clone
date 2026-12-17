import express from "express";
import { protect } from "../middleware/authmiddleware.js";

import {
  createConversation,
  getConversations,
  getMessages,
  markMessagesSeen,
} from "../controllers/convController.js";

import {
  sendMessage,
  deleteMessageForMe,
  unsendMessage,
} from "../controllers/messageController.js";

const router = express.Router();

// Conversation routes
router.post("/", protect, createConversation);
router.get("/", protect, getConversations);

// Message routes
router.get("/:conversationId/messages", protect, getMessages);
router.post("/:conversationId/message", protect, sendMessage);
router.put("/:conversationId/seen", protect, markMessagesSeen);

// Delete message for current user
router.delete("/message/:messageId", protect, deleteMessageForMe);

// Unsend message for everyone
router.put("/message/:messageId/unsend", protect, unsendMessage);

export default router;
