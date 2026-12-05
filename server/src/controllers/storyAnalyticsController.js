import mongoose from "mongoose";
import Story from "../models/storyModel.js";
import StoryView from "../models/storyViewModel.js";
import StoryInteraction from "../models/storyInteractionModel.js";

export const getStoryAnalytics = async (req, res) => {
  try {
    const { storyId } = req.params;
    const userId = req.user._id;

    // Validate story ID
    if (!mongoose.Types.ObjectId.isValid(storyId)) {
      return res.status(400).json({
        message: "Invalid story ID.",
      });
    }

    // Verify that the story belongs to the logged-in user
    const story = await Story.findOne({
      _id: storyId,
      user: userId,
    });

    if (!story) {
      return res.status(404).json({
        message: "Story not found.",
      });
    }

    // Calculate views and completion statistics
    const viewStats = await StoryView.aggregate([
      {
        $match: {
          story: story._id,
        },
      },
      {
        $group: {
          _id: null,
          totalViews: { $sum: "$viewCount" },
          uniqueViewers: { $sum: 1 },
          completedViews: {
            $sum: {
              $cond: ["$completed", 1, 0],
            },
          },
        },
      },
    ]);

    // Count reactions by emoji
    const reactionStats = await StoryInteraction.aggregate([
      {
        $match: {
          story: story._id,
          type: "reaction",
        },
      },
      {
        $group: {
          _id: "$reaction",
          count: { $sum: 1 },
        },
      },
      {
        $sort: {
          count: -1,
        },
      },
    ]);

    // Count replies
    const replyCount = await StoryInteraction.countDocuments({
      story: story._id,
      type: "reply",
    });

    const stats = viewStats[0] || {
      totalViews: 0,
      uniqueViewers: 0,
      completedViews: 0,
    };

    // Calculate completion rate
    const completionRate =
      stats.uniqueViewers > 0
        ? Number(
            ((stats.completedViews / stats.uniqueViewers) * 100).toFixed(2),
          )
        : 0;

    return res.status(200).json({
      message: "Story analytics fetched successfully.",
      analytics: {
        totalViews: stats.totalViews,
        uniqueViewers: stats.uniqueViewers,
        completedViews: stats.completedViews,
        completionRate,
        reactions: reactionStats.map((item) => ({
          reaction: item._id,
          count: item.count,
        })),
        replyCount,
      },
    });
  } catch (error) {
    console.error("Get story analytics error:", error);

    return res.status(500).json({
      message: "Failed to fetch story analytics.",
    });
  }
};

export const getStoryViewers = async (req, res) => {
  try {
    const { storyId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(storyId)) {
      return res.status(400).json({
        message: "Invalid story ID.",
      });
    }

    // Verify story ownership
    const story = await Story.findOne({
      _id: storyId,
      user: userId,
    });

    if (!story) {
      return res.status(404).json({
        message: "Story not found.",
      });
    }

    // Fetch viewers with their profile information
    const viewers = await StoryView.find({
      story: storyId,
    })
      .populate("viewer", "username fullName profilePicture")
      .sort({ viewedAt: -1 })
      .lean();

    return res.status(200).json({
      count: viewers.length,
      viewers,
    });
  } catch (error) {
    console.error("Get story viewers error:", error);

    return res.status(500).json({
      message: "Failed to fetch story viewers.",
    });
  }
};

export const getStoryReplies = async (req, res) => {
  try {
    const { storyId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(storyId)) {
      return res.status(400).json({
        message: "Invalid story ID.",
      });
    }

    // Verify story ownership
    const story = await Story.findOne({
      _id: storyId,
      user: userId,
    });

    if (!story) {
      return res.status(404).json({
        message: "Story not found.",
      });
    }

    // Fetch all replies for this story
    const replies = await StoryInteraction.find({
      story: storyId,
      type: "reply",
    })
      .populate("user", "username fullName profilePicture")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: replies.length,
      replies,
    });
  } catch (error) {
    console.error("Get story replies error:", error);

    return res.status(500).json({
      message: "Failed to fetch story replies.",
    });
  }
};

export const getStoryViewTimeline = async (req, res) => {
  try {
    const { storyId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(storyId)) {
      return res.status(400).json({
        message: "Invalid story ID.",
      });
    }

    // Verify story ownership
    const story = await Story.findOne({
      _id: storyId,
      user: userId,
    });

    if (!story) {
      return res.status(404).json({
        message: "Story not found.",
      });
    }

    // Group view records by hour
    const timeline = await StoryView.aggregate([
      {
        $match: {
          story: story._id,
        },
      },
      {
        $group: {
          _id: {
            $dateToString: {
              format: "%Y-%m-%d %H:00",
              date: "$viewedAt",
              timezone: "Asia/Kolkata",
            },
          },
          uniqueViewers: { $sum: 1 },
          totalViews: { $sum: "$viewCount" },
        },
      },
      {
        $sort: {
          _id: 1,
        },
      },
      {
        $project: {
          _id: 0,
          hour: "$_id",
          uniqueViewers: 1,
          totalViews: 1,
        },
      },
    ]);

    return res.status(200).json({
      count: timeline.length,
      timeline,
    });
  } catch (error) {
    console.error("Get story timeline error:", error);

    return res.status(500).json({
      message: "Failed to fetch story view timeline.",
    });
  }
};
