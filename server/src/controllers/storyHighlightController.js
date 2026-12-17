import mongoose from "mongoose";
import Story from "../models/storyModel.js";
import StoryHighlight from "../models/storyHighlightModel.js";

// ========================================
// CREATE HIGHLIGHT
// ========================================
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

    if (typeof coverImage !== "string") {
      return res.status(400).json({
        message: "Invalid cover image.",
      });
    }

    const uniqueStoryIds = [...new Set(stories.map(String))];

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

    const highlight = await StoryHighlight.create({
      user: userId,
      title: title.trim(),
      coverImage: coverImage.trim(),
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

// ========================================
// GET MY HIGHLIGHTS
// ========================================
export const getHighlights = async (req, res) => {
  try {
    const targetUserId = req.query.userId || req.user._id;

    if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
      return res.status(400).json({
        message: "Invalid user ID.",
      });
    }

    const highlights = await StoryHighlight.find({
      user: targetUserId,
    })
      .populate({
        path: "user",
        select: "username fullName profilePicture",
      })
      .populate({
        path: "stories",
        match: { isDeleted: false },
        select: "media privacy createdAt expiresAt",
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

// ========================================
// UPDATE HIGHLIGHT
// ========================================
export const updateHighlight = async (req, res) => {
  try {
    const { highlightId } = req.params;
    const { title, coverImage } = req.body;

    if (!mongoose.Types.ObjectId.isValid(highlightId)) {
      return res.status(400).json({
        message: "Invalid highlight ID.",
      });
    }

    const highlight = await StoryHighlight.findOne({
      _id: highlightId,
      user: req.user._id,
    });

    if (!highlight) {
      return res.status(404).json({
        message: "Highlight not found.",
      });
    }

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

// ========================================
// DELETE HIGHLIGHT
// ========================================
export const deleteHighlight = async (req, res) => {
  try {
    const { highlightId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(highlightId)) {
      return res.status(400).json({
        message: "Invalid highlight ID.",
      });
    }

    const highlight = await StoryHighlight.findOneAndDelete({
      _id: highlightId,
      user: req.user._id,
    });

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

// ========================================
// ADD STORY TO HIGHLIGHT
// ========================================
export const addStoryToHighlight = async (req, res) => {
  try {
    const { highlightId, storyId } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(highlightId) ||
      !mongoose.Types.ObjectId.isValid(storyId)
    ) {
      return res.status(400).json({
        message: "Invalid highlight or story ID.",
      });
    }

    const highlight = await StoryHighlight.findOne({
      _id: highlightId,
      user: req.user._id,
    });

    if (!highlight) {
      return res.status(404).json({
        message: "Highlight not found.",
      });
    }

    const story = await Story.findOne({
      _id: storyId,
      user: req.user._id,
      isDeleted: false,
    });

    if (!story) {
      return res.status(404).json({
        message: "Story not found or does not belong to you.",
      });
    }

    if (highlight.stories.some((id) => id.toString() === storyId)) {
      return res.status(400).json({
        message: "This story is already in the highlight.",
      });
    }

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

// ========================================
// REMOVE STORY FROM HIGHLIGHT
// ========================================
export const removeStoryFromHighlight = async (req, res) => {
  try {
    const { highlightId, storyId } = req.params;

    if (
      !mongoose.Types.ObjectId.isValid(highlightId) ||
      !mongoose.Types.ObjectId.isValid(storyId)
    ) {
      return res.status(400).json({
        message: "Invalid highlight or story ID.",
      });
    }

    const highlight = await StoryHighlight.findOne({
      _id: highlightId,
      user: req.user._id,
    });

    if (!highlight) {
      return res.status(404).json({
        message: "Highlight not found.",
      });
    }

    const storyExists = highlight.stories.some(
      (id) => id.toString() === storyId,
    );

    if (!storyExists) {
      return res.status(404).json({
        message: "Story not found in this highlight.",
      });
    }

    // --- REPLACE FROM HERE DOWN ---
    const removedStory = await Story.findById(storyId).select("media.url").lean();
    const removedUrls = new Set(
      (removedStory?.media || []).map((m) => m.url),
    );

    highlight.stories = highlight.stories.filter(
      (id) => id.toString() !== storyId,
    );

    if (highlight.stories.length === 0) {
      await StoryHighlight.deleteOne({
        _id: highlight._id,
        user: req.user._id,
      });
    } else {
      if (removedUrls.has(highlight.coverImage)) {
        const nextStory = await Story.findById(highlight.stories[0])
          .select("media.url")
          .lean();
        highlight.coverImage = nextStory?.media?.[0]?.url || "";
      }
      await highlight.save();
    }

    return res.status(200).json({
      message: "Story removed from highlight successfully.",
    });
  } catch (error) {
    console.error("Remove story from highlight error:", error);

    return res.status(500).json({
      message: "Failed to remove story from highlight.",
    });
  }
};