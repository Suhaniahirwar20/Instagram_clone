import mongoose from "mongoose";
import Story from "../models/storyModel.js";
import {
  uploadStoryMedia,
  deleteStoryMedia,
} from "../services/storyMediaService.js";
import {
  removeStoryFromAllHighlights,
  updateHighlightCover,
} from "../services/storyHighlightService.js";
import Follow from "../models/followModel.js";
import CloseFriend from "../models/closeFriendModel.js";
import StoryView from "../models/storyViewModel.js";
import StoryInteraction from "../models/storyInteractionModel.js";
import Conversation from "../models/conversationModel.js";
import Message from "../models/messageModel.js";
import User from "../models/userModel.js";
import { emitToUser } from "../socket.js";

export const createStory = async (req, res) => {
  const uploadedMedia = [];

  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({
        message: "Please upload at least one image or video.",
      });
    }

    // Upload all selected media files to Cloudinary
    for (const file of req.files) {
      const media = await uploadStoryMedia(file);
      uploadedMedia.push(media);
    }

    // Get privacy setting
    const { privacy = "public" } = req.body;

    if (!["public", "followers", "closeFriends"].includes(privacy)) {
      // Remove uploaded files if privacy is invalid
      await Promise.allSettled(
        uploadedMedia.map((media) =>
          deleteStoryMedia(media.publicId, media.type),
        ),
      );

      return res.status(400).json({
        message: "Invalid story privacy setting.",
      });
    }

    // Create story with 24-hour expiry
    const story = await Story.create({
      user: req.user._id,
      media: uploadedMedia,
      privacy,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    return res.status(201).json({
      message: "Story created successfully.",
      story,
    });
  } catch (error) {
    // Clean up Cloudinary files if story creation fails
    if (uploadedMedia.length > 0) {
      await Promise.allSettled(
        uploadedMedia.map((media) =>
          deleteStoryMedia(media.publicId, media.type),
        ),
      );
    }

    console.error("Create story error:", error);

    return res.status(500).json({
      message: "Failed to create story.",
    });
  }
};

export const getStories = async (req, res) => {
  try {
    const currentUserId = req.user._id;

    // Find users whom the logged-in user follows
    const following = await Follow.find({
      follower: currentUserId,
    }).distinct("following");

    // Find users in the logged-in user's Close Friends list
    const closeFriends = await CloseFriend.find({
      closeFriend: currentUserId,
    }).distinct("user");

    // Fetch active stories
    const stories = await Story.find({
      isArchived: false,
      isDeleted: false,
      expiresAt: { $gt: new Date() },

      $or: [
        // Public stories
        { privacy: "public" },
        // My own stories
        {
          user: currentUserId,
        },

        // Stories posted by users whom I follow
        {
          privacy: "followers",
          user: { $in: following },
        },

        // Stories shared with me as a Close Friend
        {
          privacy: "closeFriends",
          user: { $in: closeFriends },
        },
      ],
    })
      .populate("user", "username fullName profilePicture")
      .sort({ createdAt: -1 })
      .lean();

    const storyIds = stories.map((story) => story._id);

    const viewedSlides = await StoryView.find({
      viewer: currentUserId,
      story: { $in: storyIds },
    })
      .select("story media")
      .lean();

    const viewedSlideIds = viewedSlides.map(
      (view) => `${view.story.toString()}:${view.media.toString()}`,
    );

    return res.status(200).json({
      count: stories.length,
      stories,
      viewedSlideIds,
    });
  } catch (error) {
    console.error("Get stories error:", error);

    return res.status(500).json({
      message: "Failed to fetch stories.",
    });
  }
};

export const viewStory = async (req, res) => {
  try {
    const { storyId } = req.params;
    const { mediaId } = req.body;
    const viewerId = req.user._id;

    // Validate IDs
    if (
      !mongoose.Types.ObjectId.isValid(storyId) ||
      !mongoose.Types.ObjectId.isValid(mediaId)
    ) {
      return res.status(400).json({
        message: "Invalid story or media ID.",
      });
    }

    // Find active story
    const story = await Story.findOne({
      _id: storyId,
      isArchived: false,
      isDeleted: false,
      expiresAt: { $gt: new Date() },
    });

    if (!story) {
      return res.status(404).json({
        message: "Story not found or expired.",
      });
    }

    // Find the exact slide
    const media = story.media.id(mediaId);

    if (!media) {
      return res.status(404).json({
        message: "Story slide not found.",
      });
    }

    // Do not count owner's own views
    if (story.user.toString() === viewerId.toString()) {
      return res.status(200).json({
        message: "You are viewing your own story.",
        view: null,
      });
    }

    // Check viewing permission
    let hasAccess = false;

    if (story.privacy === "public") {
      hasAccess = true;
    } else if (story.privacy === "followers") {
      hasAccess = await Follow.exists({
        follower: viewerId,
        following: story.user,
      });
    } else if (story.privacy === "closeFriends") {
      hasAccess = await CloseFriend.exists({
        user: story.user,
        closeFriend: viewerId,
      });
    }

    if (!hasAccess) {
      return res.status(403).json({
        message: "You are not allowed to view this story.",
      });
    }

    const completionPercentage = Math.min(
      100,
      Math.max(0, Number(req.body.completionPercentage) || 0),
    );

    const watchDuration = Math.max(0, Number(req.body.watchDuration) || 0);

    const existingView = await StoryView.findOne({
      story: storyId,
      media: mediaId,
      viewer: viewerId,
    });

    let view;
    let isNewViewer = false;
    let newlyCompleted = false;

    if (existingView) {
      const wasCompleted = existingView.completed;

      view = await StoryView.findOneAndUpdate(
        {
          _id: existingView._id,
        },
        {
          $inc: { viewCount: 1 },
          $set: {
            viewedAt: new Date(),
            lastViewedAt: new Date(),
            watchDuration,
          },
          $max: { completionPercentage },
        },
        {
          new: true,
          runValidators: true,
        },
      );

      if (completionPercentage >= 100 && !wasCompleted) {
        view.completed = true;
        await view.save();
        newlyCompleted = true;
      }
    } else {
      try {
        view = await StoryView.create({
          story: storyId,
          media: mediaId,
          viewer: viewerId,
          viewCount: 1,
          watchDuration,
          completionPercentage,
          completed: completionPercentage >= 100,
        });

        isNewViewer = true;
        newlyCompleted = completionPercentage >= 100;
      } catch (error) {
        // Handle simultaneous first views by the same user
        if (error.code !== 11000) {
          throw error;
        }

        view = await StoryView.findOneAndUpdate(
          {
            story: storyId,
            media: mediaId,
            viewer: viewerId,
          },
          {
            $inc: { viewCount: 1 },
            $set: {
              viewedAt: new Date(),
              lastViewedAt: new Date(),
              watchDuration,
            },
            $max: { completionPercentage },
          },
          {
            new: true,
            runValidators: true,
          },
        );

        if (completionPercentage >= 100 && !view.completed) {
          view.completed = true;
          await view.save();
          newlyCompleted = true;
        }
      }
    }

    // Update cached statistics for this slide
    const statsUpdate = {
      $inc: {
        "media.$.stats.totalViews": 1,
      },
    };

    if (isNewViewer) {
      statsUpdate.$inc["media.$.stats.uniqueViewers"] = 1;
    }

    if (newlyCompleted) {
      statsUpdate.$inc["media.$.stats.completedCount"] = 1;
    }

    await Story.updateOne(
      {
        _id: storyId,
        "media._id": mediaId,
      },
      statsUpdate,
    );

    emitToUser(story.user, "story-view-updated", {
      storyId: story._id,
      mediaId,
      viewerId,
      isNewViewer,
      newlyCompleted,
      viewedAt: view.lastViewedAt || new Date(),
    });

    return res.status(200).json({
      message: "Slide view recorded successfully.",
      view,
      mediaId,
    });
  } catch (error) {
    console.error("View story slide error:", error);

    return res.status(500).json({
      message: "Failed to record slide view.",
    });
  }
};

export const interactWithStory = async (req, res) => {
  try {
    const { storyId } = req.params;
    const { mediaId, type, reaction, message } = req.body;
    const userId = req.user._id;

    // Validate IDs
    if (
      !mongoose.Types.ObjectId.isValid(storyId) ||
      !mongoose.Types.ObjectId.isValid(mediaId)
    ) {
      return res.status(400).json({
        message: "Invalid story or media ID.",
      });
    }

    // Find active story
    const story = await Story.findOne({
      _id: storyId,
      isArchived: false,
      isDeleted: false,
      expiresAt: { $gt: new Date() },
    });

    if (!story) {
      return res.status(404).json({
        message: "Story not found or expired.",
      });
    }

    // Validate individual slide
    const media = story.media.id(mediaId);

    if (!media) {
      return res.status(404).json({
        message: "Story slide not found.",
      });
    }

    // Owner cannot interact with own story
    if (story.user.toString() === userId.toString()) {
      return res.status(403).json({
        message: "You cannot interact with your own story.",
      });
    }

    // Check viewing permission
    let hasAccess = false;

    if (story.privacy === "public") {
      hasAccess = true;
    } else if (story.privacy === "followers") {
      hasAccess = await Follow.exists({
        follower: userId,
        following: story.user,
      });
    } else if (story.privacy === "closeFriends") {
      hasAccess = await CloseFriend.exists({
        user: story.user,
        closeFriend: userId,
      });
    }

    if (!hasAccess) {
      return res.status(403).json({
        message: "You are not allowed to interact with this story.",
      });
    }

    if (!["reaction", "reply"].includes(type)) {
      return res.status(400).json({
        message: "Invalid interaction type.",
      });
    }

    // ========================================
    // REACTION
    // ========================================
    if (type === "reaction") {
      if (!reaction || typeof reaction !== "string" || !reaction.trim()) {
        return res.status(400).json({
          message: "Please provide a valid reaction.",
        });
      }

      const existingReaction = await StoryInteraction.findOne({
        story: storyId,
        media: mediaId,
        user: userId,
        type: "reaction",
      });

      const interaction = await StoryInteraction.findOneAndUpdate(
        {
          story: storyId,
          media: mediaId,
          user: userId,
          type: "reaction",
        },
        {
          $set: {
            reaction: reaction.trim(),
            message: "",
          },
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
          setDefaultsOnInsert: true,
        },
      );

      let conversation = await Conversation.findOne({
        isGroup: false,
        participants: { $all: [userId, story.user], $size: 2 },
      });
      if (!conversation) {
        conversation = await Conversation.create({
          participants: [userId, story.user],
          isGroup: false,
        });
      }

      const reactionMessage = await Message.create({
        conversation: conversation._id,
        sender: userId,
        text: reaction.trim(),
        storyReaction: {
          story: story._id,
          media: media._id,
          previewUrl: media.url,
          reaction: reaction.trim(),
        },
      });
      await Conversation.findByIdAndUpdate(conversation._id, {
        lastMessage: reactionMessage._id,
        lastMessageAt: reactionMessage.createdAt,
      });
      const populatedReactionMessage = await Message.findById(
        reactionMessage._id,
      ).populate("sender", "username fullName profilePicture isVerified");

      // Count only the first reaction from this user on this slide
      if (!existingReaction) {
        await Story.updateOne(
          {
            _id: storyId,
            "media._id": mediaId,
          },
          {
            $inc: {
              "media.$.stats.reactionsCount": 1,
            },
          },
        );
      }

      emitToUser(story.user, "story-reaction-updated", {
        storyId: story._id,
        mediaId,
        interaction,
      });
      emitToUser(
        story.user,
        "new-message-notification",
        populatedReactionMessage,
      );
      emitToUser(userId, "new-message-notification", populatedReactionMessage);

      return res.status(200).json({
        message: "Reaction saved successfully.",
        interaction,
        chatMessage: populatedReactionMessage,
      });
    }

    // ========================================
    // REPLY
    // ========================================
    if (type === "reply") {
      if (!message || typeof message !== "string" || !message.trim()) {
        return res.status(400).json({
          message: "Please provide a reply message.",
        });
      }

      const interaction = await StoryInteraction.create({
        story: storyId,
        media: mediaId,
        user: userId,
        type: "reply",
        message: message.trim(),
      });

      // Every new reply increments the slide's reply count
      await Story.updateOne(
        {
          _id: storyId,
          "media._id": mediaId,
        },
        {
          $inc: {
            "media.$.stats.repliesCount": 1,
          },
        },
      );

      emitToUser(story.user, "story-reply-updated", {
        storyId: story._id,
        mediaId,
        interaction,
      });

      return res.status(201).json({
        message: "Reply sent successfully.",
        interaction,
      });
    }
  } catch (error) {
    console.error("Story interaction error:", error);

    return res.status(500).json({
      message: "Failed to process story interaction.",
    });
  }
};

export const addCloseFriend = async (req, res) => {
  try {
    const { friendId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    // A user cannot add themselves
    if (userId.toString() === friendId) {
      return res.status(400).json({
        message: "You cannot add yourself to Close Friends.",
      });
    }

    // Check whether the selected user exists
    const friend = await User.findById(friendId);

    if (!friend) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    // Add the user to Close Friends
    const closeFriend = await CloseFriend.findOneAndUpdate(
      {
        user: userId,
        closeFriend: friendId,
      },
      {
        $setOnInsert: {
          user: userId,
          closeFriend: friendId,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      },
    );

    return res.status(200).json({
      message: "User added to Close Friends successfully.",
      closeFriend,
    });
  } catch (error) {
    console.error("Add close friend error:", error);

    return res.status(500).json({
      message: "Failed to add Close Friend.",
    });
  }
};

export const getCloseFriends = async (req, res) => {
  try {
    const userId = req.user._id;

    // Find all users added to the logged-in user's Close Friends list
    const closeFriends = await CloseFriend.find({
      user: userId,
    })
      .populate("closeFriend", "username fullName profilePicture")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: closeFriends.length,
      closeFriends,
    });
  } catch (error) {
    console.error("Get close friends error:", error);

    return res.status(500).json({
      message: "Failed to fetch Close Friends list.",
    });
  }
};

// Add to controllers/storyController.js
export const searchCloseFriendCandidates = async (req, res) => {
  try {
    const userId = req.user._id;
    const q = (req.query.q || "").trim();

    if (!q) {
      return res.status(200).json({ users: [] });
    }

    const users = await User.find({
      _id: { $ne: userId },
      $or: [
        { username: { $regex: q, $options: "i" } },
        { fullName: { $regex: q, $options: "i" } },
      ],
    })
      .select("username fullName profilePicture")
      .limit(20)
      .lean();

    return res.status(200).json({ users });
  } catch (error) {
    console.error("Search close friend candidates error:", error);
    return res.status(500).json({ message: "Failed to search users." });
  }
};

export const removeCloseFriend = async (req, res) => {
  try {
    const { friendId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(friendId)) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    // Find and remove the Close Friend relationship
    const removedFriend = await CloseFriend.findOneAndDelete({
      user: userId,
      closeFriend: friendId,
    });

    // Check whether the relationship existed
    if (!removedFriend) {
      return res.status(404).json({
        message: "User is not in your Close Friends list.",
      });
    }

    return res.status(200).json({
      message: "User removed from Close Friends successfully.",
    });
  } catch (error) {
    console.error("Remove close friend error:", error);

    return res.status(500).json({
      message: "Failed to remove Close Friend.",
    });
  }
};

// controllers/storyController.js
export const getArchivedStories = async (req, res) => {
  try {
    const stories = await Story.find({
      user: req.user._id,
      isArchived: true,
      isDeleted: false,
    })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: stories.length,
      stories,
    });
  } catch (error) {
    console.error("Get archived stories error:", error);
    return res
      .status(500)
      .json({ message: "Failed to fetch archived stories." });
  }
};

export const deleteStoryMediaSlide = async (req, res) => {
  try {
    const { storyId, mediaId } = req.params;
    const userId = req.user._id;

    // Validate both IDs
    if (
      !mongoose.Types.ObjectId.isValid(storyId) ||
      !mongoose.Types.ObjectId.isValid(mediaId)
    ) {
      return res.status(400).json({
        message: "Invalid story or media ID.",
      });
    }

    // Find the story and verify ownership
    const story = await Story.findOne({
      _id: storyId,
      user: userId,
      isDeleted: false,
    });

    if (!story) {
      return res.status(404).json({
        message: "Story not found.",
      });
    }

    // Find the exact media slide
    const media = story.media.id(mediaId);

    if (!media) {
      return res.status(404).json({
        message: "Story slide not found.",
      });
    }

    const deletedMediaUrl = media.url;

    const remainingMedia = story.media.filter(
      (item) => item._id.toString() !== mediaId,
    );

    // Delete only the selected Cloudinary file
    let mediaCleanupPending = false;

    try {
      const cloudinaryResult = await deleteStoryMedia(
        media.publicId,
        media.type,
      );

      if (
        cloudinaryResult.result !== "ok" &&
        cloudinaryResult.result !== "not found"
      ) {
        mediaCleanupPending = true;
      }
    } catch (error) {
      console.error("Cloudinary story media deletion failed:", error);
      mediaCleanupPending = true;
    }

    if (mediaCleanupPending) {
      return res.status(500).json({
        message: "Unable to delete story media. Please try again.",
      });
    }

    // Remove analytics belonging to this slide only
    await StoryView.deleteMany({
      story: story._id,
      media: mediaId,
    });

    await StoryInteraction.deleteMany({
      story: story._id,
      media: mediaId,
    });

    // If this was the last slide, delete the parent story
    if (remainingMedia.length === 0) {
      await removeStoryFromAllHighlights(story._id);

      await Story.deleteOne({
        _id: story._id,
        user: userId,
      });

      return res.status(200).json({
        message: "Story deleted successfully.",
        deletedMediaId: mediaId,
        storyDeleted: true,
        mediaCleanupPending,
      });
    }

    // Remove only the selected slide
    story.media.pull(mediaId);
    await story.save();

    // If the deleted slide was a highlight cover,
    // replace it with another remaining slide
    await updateHighlightCover(
      story._id,
      deletedMediaUrl,
      remainingMedia[0].url,
    );

    return res.status(200).json({
      message: "Story slide deleted successfully.",
      deletedMediaId: mediaId,
      storyDeleted: false,
      remainingMediaCount: remainingMedia.length,
      mediaCleanupPending,
    });
  } catch (error) {
    console.error("Delete story slide error:", error);

    return res.status(500).json({
      message: "Failed to delete story slide.",
    });
  }
};
