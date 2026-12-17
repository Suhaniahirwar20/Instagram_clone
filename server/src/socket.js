import { Server } from "socket.io";
import jwt from "jsonwebtoken";

import User from "./models/userModel.js";
import Session from "./models/sessionModel.js";
import Conversation from "./models/conversationModel.js";
import Message from "./models/messageModel.js";

let io;

export const emitToUser = (userId, event, data) => {
  if (!io || !userId) return;

  io.to(userId.toString()).emit(event, data);
};

export const initSocket = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
  });

  // Authenticate every socket connection
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      if (!decoded.id || !decoded.sid) {
        return next(new Error("Invalid access token"));
      }

      const user = await User.findById(decoded.id).select(
        "-password -refreshToken",
      );

      if (!user) {
        return next(new Error("User not found"));
      }

      const session = await Session.findOne({
        _id: decoded.sid,
        userId: decoded.id,
        isRevoked: false,
        expiresAt: { $gt: new Date() },
      });

      if (!session) {
        return next(new Error("Session expired or revoked"));
      }

      socket.userId = user._id.toString();

      next();
    } catch (error) {
      console.error("Socket authentication error:", error.message);
      next(new Error("Invalid or expired access token"));
    }
  });

  io.on("connection", (socket) => {
    console.log("Authenticated socket connected:", socket.id);

    // Automatically join the authenticated user's private room
    socket.join(socket.userId);

    // JOIN CONVERSATION
    socket.on("join-conversation", async (conversationId) => {
      try {
        const conversation = await Conversation.findOne({
          _id: conversationId,
          participants: socket.userId,
        });

        if (!conversation) {
          socket.emit("socket-error", {
            message: "You are not a participant in this conversation.",
          });
          return;
        }

        socket.join(conversationId.toString());
      } catch (error) {
        console.error("Join conversation error:", error.message);
      }
    });

    // LEAVE CONVERSATION
    socket.on("leave-conversation", (conversationId) => {
      socket.leave(conversationId.toString());
    });

    // SEND MESSAGE
    socket.on("send-message", async (data) => {
      try {
        const { conversationId, text, media } = data;

        const conversation = await Conversation.findOne({
          _id: conversationId,
          participants: socket.userId,
        });

        if (!conversation) {
          socket.emit("socket-error", {
            message: "You cannot send messages to this conversation.",
          });
          return;
        }

        const message = await Message.create({
          conversation: conversationId,
          sender: socket.userId,
          text,
          media,
        });

        await Conversation.findByIdAndUpdate(conversationId, {
          lastMessage: message._id,
          lastMessageAt: new Date(),
        });

        const populatedMessage = await Message.findById(message._id).populate(
          "sender",
          "username fullName profilePicture",
        );

        io.to(conversationId.toString()).emit(
          "receive-message",
          populatedMessage,
        );
      } catch (error) {
        console.error("Send message error:", error.message);
      }
    });

    // TYPING
    socket.on("typing", async ({ conversationId }) => {
      try {
        const isParticipant = await Conversation.exists({
          _id: conversationId,
          participants: socket.userId,
        });

        if (!isParticipant) return;

        socket.to(conversationId.toString()).emit("typing", {
          conversationId,
          userId: socket.userId,
        });
      } catch (error) {
        console.error("Typing event error:", error.message);
      }
    });

    // STOP TYPING
    socket.on("stop-typing", async ({ conversationId }) => {
      try {
        const isParticipant = await Conversation.exists({
          _id: conversationId,
          participants: socket.userId,
        });

        if (!isParticipant) return;

        socket.to(conversationId.toString()).emit("stop-typing", {
          conversationId,
          userId: socket.userId,
        });
      } catch (error) {
        console.error("Stop typing event error:", error.message);
      }
    });

    socket.on("disconnect", () => {
      console.log("Socket disconnected:", socket.id);
    });
  });
};

export { io };
