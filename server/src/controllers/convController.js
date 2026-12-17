import mongoose from "mongoose";
import User from "../models/userModel.js";
import Conversation from "../models/conversationModel.js";
import Message from "../models/messageModel.js";
import { io } from "../socket.js";

// ========================================
// CREATE CONVERSATION
// ========================================
export const createConversation = async (req, res) => {
  try {
    const { receiverId } = req.body;
    const currentUserId = req.user._id.toString();

    // Validate receiverId
    if (!Array.isArray(receiverId) || receiverId.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Receiver IDs are required",
      });
    }

    // Validate ObjectId format
    const invalidIds = receiverId.filter(
      (id) => typeof id !== "string" || !/^[0-9a-fA-F]{24}$/.test(id),
    );

    if (invalidIds.length > 0) {
      return res.status(400).json({
        success: false,
        message: "One or more receiver IDs are invalid",
      });
    }

    // Remove duplicates and the current user's ID
    const receiverIds = [
      ...new Set(receiverId.filter((id) => id !== currentUserId)),
    ];

    if (receiverIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Valid receiver IDs are required",
      });
    }

    // Check whether all receiver users exist
    const existingUsers = await User.find({
      _id: { $in: receiverIds },
    }).select("_id");

    if (existingUsers.length !== receiverIds.length) {
      return res.status(404).json({
        success: false,
        message: "One or more receiver users do not exist",
      });
    }

    // Find existing one-to-one conversations
    const existingConversations = await Conversation.find({
      isGroup: false,
      participants: currentUserId,
      $or: receiverIds.map((id) => ({
        participants: id,
      })),
    })
      .populate("participants", "username fullName profilePicture isVerified")
      .populate({
        path: "lastMessage",
        populate: {
          path: "sender",
          select: "username fullName profilePicture",
        },
      });

    const existingReceiverIds = new Set();

    existingConversations.forEach((conversation) => {
      const otherUser = conversation.participants.find(
        (participant) => participant._id.toString() !== currentUserId,
      );

      if (otherUser) {
        existingReceiverIds.add(otherUser._id.toString());
      }
    });

    // Create missing conversations
    const conversationsToCreate = receiverIds
      .filter((id) => !existingReceiverIds.has(id))
      .map((id) => ({
        participants: [currentUserId, id],
        isGroup: false,
      }));

    let newConversations = [];

    if (conversationsToCreate.length) {
      const created = await Conversation.insertMany(conversationsToCreate);

      newConversations = await Conversation.find({
        _id: {
          $in: created.map((conversation) => conversation._id),
        },
      }).populate(
        "participants",
        "username fullName profilePicture isVerified",
      );
    }

    return res.status(200).json({
      success: true,
      conversations: [...existingConversations, ...newConversations],
    });
  } catch (error) {
    console.error("Create conversation error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ========================================
// GET ALL USER CONVERSATIONS
// ========================================
export const getConversations = async (req, res) => {
  try {
    const currentUserId = req.user._id;

    const conversations = await Conversation.find({
      participants: currentUserId,
    })
      .populate("participants", "username fullName profilePicture isVerified")
      .populate({
        path: "lastMessage",
        populate: {
          path: "sender",
          select: "username fullName profilePicture",
        },
      })
      .sort({ lastMessageAt: -1 });

    // Hide conversations where the latest message was deleted for this user.
    // The conversation itself remains visible.
    const result = await Promise.all(
      conversations.map(async (conversation) => {
        const item = conversation.toObject();

        if (
          item.lastMessage?.deletedFor?.some(
            (id) => id.toString() === currentUserId.toString(),
          )
        ) {
          const previousMessage = await Message.findOne({
            conversation: conversation._id,
            deletedFor: { $ne: currentUserId },
          })
            .populate("sender", "username fullName profilePicture isVerified")
            .sort({ createdAt: -1 });

          item.lastMessage = previousMessage;
        }

        return item;
      }),
    );

    return res.status(200).json({
      success: true,
      conversations: result,
    });
  } catch (error) {
    console.error("Get conversations error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ========================================
// GET CONVERSATION MESSAGES
// ========================================
export const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const currentUserId = req.user._id;

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: currentUserId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const messages = await Message.find({
      conversation: conversationId,
      deletedFor: { $ne: currentUserId },
    })
      .populate("sender", "username fullName profilePicture isVerified")
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      messages,
    });
  } catch (error) {
    console.error("Get messages error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ========================================
// MARK MESSAGES AS SEEN
// ========================================
export const markMessagesSeen = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const currentUserId = req.user._id;

    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: currentUserId,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    await Message.updateMany(
      {
        conversation: conversationId,
        sender: { $ne: currentUserId },
        isSeen: false,
        isDeleted: false,
        deletedFor: { $ne: currentUserId },
      },
      {
        $set: {
          isSeen: true,
          seenAt: new Date(),
        },
      },
    );

    const payload = {
      conversationId: conversationId.toString(),
      userId: currentUserId.toString(),
    };

    // Notify other participants through their private rooms
    conversation.participants.forEach((participantId) => {
      if (participantId.toString() !== currentUserId.toString()) {
        io.to(participantId.toString()).emit("messages-seen", payload);
      }
    });

    return res.status(200).json({
      success: true,
      message: "Messages marked as seen",
    });
  } catch (error) {
    console.error("Mark messages seen error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
