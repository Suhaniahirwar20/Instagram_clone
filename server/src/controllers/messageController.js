import Conversation from "../models/conversationModel.js";
import Message from "../models/messageModel.js";
import { io } from "../socket.js";

// ========================================
// SEND MESSAGE
// ========================================
export const sendMessage = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { text = "", media = null } = req.body;

    const messageText = typeof text === "string" ? text.trim() : "";

    const hasMedia =
      media &&
      typeof media.url === "string" &&
      media.url.trim().length > 0 &&
      ["image", "video"].includes(media.type);

    if (!messageText && !hasMedia) {
      return res.status(400).json({
        success: false,
        message: "Message cannot be empty",
      });
    }

    // Verify conversation membership
    const conversation = await Conversation.findOne({
      _id: conversationId,
      participants: req.user._id,
    });

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    // Create message
    const message = await Message.create({
      conversation: conversationId,
      sender: req.user._id,
      text: messageText,
      media: hasMedia
        ? {
            url: media.url.trim(),
            publicId: media.publicId || "",
            type: media.type,
          }
        : undefined,
    });

    // Update conversation's latest message
    await Conversation.findByIdAndUpdate(conversationId, {
      lastMessage: message._id,
      lastMessageAt: new Date(),
    });

    // Populate sender
    const populatedMessage = await Message.findById(message._id).populate(
      "sender",
      "username fullName profilePicture isVerified",
    );

    // Notify users currently viewing this conversation
    io.to(conversationId.toString()).emit("receive-message", populatedMessage);

    // Notify every participant through their private room
    conversation.participants.forEach((participantId) => {
      io.to(participantId.toString()).emit(
        "new-message-notification",
        populatedMessage,
      );
    });

    return res.status(201).json({
      success: true,
      message: populatedMessage,
    });
  } catch (error) {
    console.error("Send message error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ========================================
// DELETE MESSAGE FOR ME
// ========================================
export const deleteMessageForMe = async (req, res) => {
  try {
    const { messageId } = req.params;
    const currentUserId = req.user._id;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    // Verify conversation membership
    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: currentUserId,
    });

    if (!conversation) {
      return res.status(403).json({
        success: false,
        message: "You cannot delete this message",
      });
    }

    // Avoid duplicate deletion entries
    await Message.updateOne(
      {
        _id: messageId,
        deletedFor: { $ne: currentUserId },
      },
      {
        $addToSet: {
          deletedFor: currentUserId,
        },
      },
    );

    io.to(currentUserId.toString()).emit("message-deleted-for-me", {
      messageId,
      userId: currentUserId.toString(),
      conversationId: message.conversation.toString(),
    });

    return res.status(200).json({
      success: true,
      message: "Message deleted for you",
    });
  } catch (error) {
    console.error("Delete message error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ========================================
// UNSEND MESSAGE FOR EVERYONE
// ========================================
export const unsendMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const currentUserId = req.user._id;

    const message = await Message.findById(messageId);

    if (!message || message.isDeleted) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      });
    }

    // Only the original sender can unsend
    if (message.sender.toString() !== currentUserId.toString()) {
      return res.status(403).json({
        success: false,
        message: "You can only unsend your own messages",
      });
    }

    // Verify conversation membership
    const conversation = await Conversation.findOne({
      _id: message.conversation,
      participants: currentUserId,
    });

    if (!conversation) {
      return res.status(403).json({
        success: false,
        message: "You cannot unsend this message",
      });
    }

    // Remove original content for everyone
    const updatedMessage = await Message.findByIdAndUpdate(
      messageId,
      {
        $set: {
          isDeleted: true,
          text: "",
          "media.url": "",
          "media.publicId": "",
        },
        $unset: {
          "media.type": 1,
          storyReaction: 1,
        },
      },
      { new: true },
    );

    const populatedMessage = await Message.findById(
      updatedMessage._id,
    ).populate("sender", "username fullName profilePicture isVerified");

    // Notify all participants, even if they haven't opened the chat
    conversation.participants.forEach((participantId) => {
      io.to(participantId.toString()).emit("message-unsent", populatedMessage);
    });

    return res.status(200).json({
      success: true,
      message: "Message unsent successfully",
      updatedMessage: populatedMessage,
    });
  } catch (error) {
    console.error("Unsend message error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
