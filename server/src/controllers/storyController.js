import mongoose from "mongoose";
import Story from "../models/storyModel.js";
import StoryHighlight from "../models/storyHighlightModel.js";
import {
  uploadStoryMedia,
  deleteStoryMedia,
} from "../services/storyMediaService.js";
import Follow from "../models/followModel.js";
import CloseFriend from "../models/closeFriendModel.js";
import StoryView from "../models/storyViewModel.js";
import StoryInteraction from "../models/storyInteractionModel.js";
import User from "../models/userModel.js";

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

    return res.status(200).json({
      count: stories.length,
      stories,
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
    const viewerId = req.user._id;

    // Find the story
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
    // Do not count the owner's own views
    if (story.user.toString() === viewerId.toString()) {
      return res.status(200).json({
        message: "You are viewing your own story.",
        view: null,
      });
    }

    // Check whether the viewer has permission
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

    // Get completion percentage from request
    const completionPercentage = Math.min(
      100,
      Math.max(0, Number(req.body.completionPercentage) || 0),
    );

    // Create or update viewer record
    const view = await StoryView.findOneAndUpdate(
      {
        story: storyId,
        viewer: viewerId,
      },
      {
        $inc: { viewCount: 1 },
        $set: { lastViewedAt: new Date() },
        $max: { completionPercentage },
        $setOnInsert: {
          viewedAt: new Date(),
          completed: false,
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
        setDefaultsOnInsert: false,
      },
    );

    // Update completion status
    if (view.completionPercentage >= 100 && !view.completed) {
      view.completed = true;
      await view.save();
    }

    return res.status(200).json({
      message: "Story view recorded successfully.",
      view,
    });
  } catch (error) {
    console.error("View story error:", error);

    return res.status(500).json({
      message: "Failed to record story view.",
    });
  }
};

export const interactWithStory = async (req, res) => {
  try {
    const { storyId } = req.params;
    const { type, reaction, message } = req.body;
    const userId = req.user._id;

    // Find an active story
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

    // Check story owner's own interaction
    if (story.user.toString() === userId.toString()) {
      return res.status(403).json({
        message: "You cannot interact with your own story.",
      });
    }

    // Check permission to view the story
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

    // Validate interaction type
    if (!["reaction", "reply"].includes(type)) {
      return res.status(400).json({
        message: "Invalid interaction type.",
      });
    }

    // Validate reaction
    if (type === "reaction") {
      if (!reaction || typeof reaction !== "string") {
        return res.status(400).json({
          message: "Please provide a valid reaction.",
        });
      }

      // One current reaction per user per story
      const interaction = await StoryInteraction.findOneAndUpdate(
        {
          story: storyId,
          user: userId,
          type: "reaction",
        },
        {
          $set: {
            reaction,
            message: "",
          },
        },
        {
          new: true,
          upsert: true,
          runValidators: true,
        },
      );

      return res.status(200).json({
        message: "Reaction saved successfully.",
        interaction,
      });
    }

    // Validate reply
    if (type === "reply") {
      if (!message || typeof message !== "string" || !message.trim()) {
        return res.status(400).json({
          message: "Please provide a reply message.",
        });
      }

      const interaction = await StoryInteraction.create({
        story: storyId,
        user: userId,
        type: "reply",
        message: message.trim(),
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

export const removeCloseFriend = async (req, res) => {
  try {
    const { friendId } = req.params;
    const userId = req.user._id;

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

export const createHighlight = async (req, res) => {
  try {
    const userId = req.user._id;
    const { title, stories, coverImage = "" } = req.body;

    if (
  typeof title !== "string" ||
  !title.trim() ||
  title.trim().length > 30
) {
  return res.status(400).json({
    message: "Title must contain between 1 and 30 characters.",
  });
}
    // Validate highlight title
    if (!title || !title.trim()) {
      return res.status(400).json({
        message: "Please provide a highlight title.",
      });
    }

    // Validate story IDs
    if (!Array.isArray(stories) || stories.length === 0) {
      return res.status(400).json({
        message: "Please select at least one story.",
      });
    }

    if (stories.some((id) => !mongoose.Types.ObjectId.isValid(id))) {
      return res.status(400).json({
        message: "Invalid story ID.",
      });
    }

    // Remove duplicate story IDs
    const uniqueStoryIds = [...new Set(stories.map(String))];

    // Verify that all selected stories belong to the logged-in user
    const userStories = await Story.find({
      _id: { $in: uniqueStoryIds },
      user: userId,
      isDeleted: false,
    }).distinct("_id");

    if (userStories.length !== uniqueStoryIds.length) {
      return res.status(400).json({
        message: "Some selected stories are invalid or do not belong to you.",
      });
    }

    // Create the highlight
    const highlight = await StoryHighlight.create({
      user: userId,
      title: title.trim(),
      coverImage,
      stories: userStories,
    });

    return res.status(201).json({
      message: "Highlight created successfully.",
      highlight,
    });
  } catch (error) {
    console.error("Create highlight error:", error);

    return res.status(500).json({
      message: "Failed to create highlight.",
    });
  }
};

export const getHighlights = async (req, res) => {
  try {
    const userId = req.user._id;

    // Find all highlights created by the logged-in user
    const highlights = await StoryHighlight.find({
      user: userId,
    })
      .populate({
        path: "stories",
        select: "media createdAt expiresAt",
      })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: highlights.length,
      highlights,
    });
  } catch (error) {
    console.error("Get highlights error:", error);

    return res.status(500).json({
      message: "Failed to fetch highlights.",
    });
  }
};

export const updateHighlight = async (req, res) => {
  try {
    const { highlightId } = req.params;
    const userId = req.user._id;
    const { title, coverImage } = req.body;

    // Find the highlight and verify its owner
    const highlight = await StoryHighlight.findOne({
      _id: highlightId,
      user: userId,
    });

    if (!highlight) {
      return res.status(404).json({
        message: "Highlight not found.",
      });
    }

    // Update title if provided
    if (title !== undefined) {
      if (
        typeof title !== "string" ||
        !title.trim() ||
        title.trim().length > 30
      ) {
        return res.status(400).json({
          message: "Title must contain between 1 and 30 characters.",
        });
      }

      highlight.title = title.trim();
    }

    // Update cover image if provided
    if (coverImage !== undefined) {
      if (typeof coverImage !== "string") {
        return res.status(400).json({
          message: "Invalid cover image.",
        });
      }

      highlight.coverImage = coverImage.trim();
    }

    await highlight.save();

    return res.status(200).json({
      message: "Highlight updated successfully.",
      highlight,
    });
  } catch (error) {
    console.error("Update highlight error:", error);

    return res.status(500).json({
      message: "Failed to update highlight.",
    });
  }
};

export const deleteHighlight = async (req, res) => {
  try {
    const { highlightId } = req.params;
    const userId = req.user._id;

    // Find and delete the highlight owned by the logged-in user
    const highlight = await StoryHighlight.findOneAndDelete({
      _id: highlightId,
      user: userId,
    });

    // Check whether the highlight exists
    if (!highlight) {
      return res.status(404).json({
        message: "Highlight not found.",
      });
    }

    return res.status(200).json({
      message: "Highlight deleted successfully.",
    });
  } catch (error) {
    console.error("Delete highlight error:", error);

    return res.status(500).json({
      message: "Failed to delete highlight.",
    });
  }
};


export const addStoryToHighlight = async (req, res) => {
  try {
    const { highlightId, storyId } = req.params;
    const userId = req.user._id;

    // Find the highlight owned by the logged-in user
    const highlight = await StoryHighlight.findOne({
      _id: highlightId,
      user: userId,
    });

    if (!highlight) {
      return res.status(404).json({
        message: "Highlight not found.",
      });
    }

    // Check whether the story exists and belongs to the user
    const story = await Story.findOne({
      _id: storyId,
      user: userId,
      isDeleted: false,
    });

    if (!story) {
      return res.status(404).json({
        message: "Story not found or does not belong to you.",
      });
    }

    // Prevent adding the same story twice
    if (highlight.stories.some((id) => id.toString() === storyId)) {
      return res.status(400).json({
        message: "This story is already in the highlight.",
      });
    }

    // Add the story to the highlight
    highlight.stories.push(story._id);

    await highlight.save();

    return res.status(200).json({
      message: "Story added to highlight successfully.",
      highlight,
    });
  } catch (error) {
    console.error("Add story to highlight error:", error);

    return res.status(500).json({
      message: "Failed to add story to highlight.",
    });
  }
};

export const removeStoryFromHighlight = async (req, res) => {
  try {
    const { highlightId, storyId } = req.params;
    const userId = req.user._id;

    // Find the highlight owned by the logged-in user
    const highlight = await StoryHighlight.findOne({
      _id: highlightId,
      user: userId,
    });

    if (!highlight) {
      return res.status(404).json({
        message: "Highlight not found.",
      });
    }

    // Check whether the story exists in this highlight
    const storyExists = highlight.stories.some(
      (id) => id.toString() === storyId
    );

    if (!storyExists) {
      return res.status(404).json({
        message: "Story not found in this highlight.",
      });
    }

    // Remove only the selected story ID
    highlight.stories = highlight.stories.filter(
      (id) => id.toString() !== storyId
    );

    await highlight.save();

    return res.status(200).json({
      message: "Story removed from highlight successfully.",
      highlight,
    });
  } catch (error) {
    console.error("Remove story from highlight error:", error);

    return res.status(500).json({
      message: "Failed to remove story from highlight.",
    });
  }
};


export const deleteStory = async (req, res) => {
  try {
    const { storyId } = req.params;
    const userId = req.user._id;

    // Find the story and verify its owner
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

    // Remove the story from all highlights
    await StoryHighlight.updateMany(
      { stories: story._id },
      { $pull: { stories: story._id } }
    );

    // Delete all media from Cloudinary
    const mediaDeletionResults = await Promise.allSettled(
      story.media.map((media) =>
        deleteStoryMedia(media.publicId, media.type)
      )
    );

    // Mark the story as deleted
    story.isDeleted = true;
    await story.save();

    return res.status(200).json({
      message: "Story deleted successfully.",
      mediaCleanupPending: mediaDeletionResults.some(
        (result) => result.status === "rejected"
      ),
    });
  } catch (error) {
    console.error("Delete story error:", error);

    return res.status(500).json({
      message: "Failed to delete story.",
    });
  }
};
