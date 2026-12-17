import mongoose from "mongoose";
import Story from "../models/storyModel.js";
import StoryView from "../models/storyViewModel.js";
import StoryInteraction from "../models/storyInteractionModel.js";

// ========================================
// HELPER: VALIDATE STORY OWNERSHIP
// ========================================
const getOwnedStory = async (storyId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(storyId)) {
    return { error: "Invalid story ID.", status: 400 };
  }

  const story = await Story.findOne({
    _id: storyId,
    user: userId,
  });

  if (!story) {
    return { error: "Story not found.", status: 404 };
  }

  return { story };
};

// ========================================
// HELPER: VALIDATE MEDIA ID
// ========================================
const validateMediaId = (story, mediaId) => {
  if (!mediaId) return { media: null };

  if (!mongoose.Types.ObjectId.isValid(mediaId)) {
    return { error: "Invalid media ID.", status: 400 };
  }

  const media = story.media.id(mediaId);

  if (!media) {
    return { error: "Story slide not found.", status: 404 };
  }

  return { media };
};

// ========================================
// STORY + INDIVIDUAL SLIDE ANALYTICS
// ========================================
export const getStoryAnalytics = async (req, res) => {
  try {
    const { storyId } = req.params;
    const { mediaId } = req.query;
    const userId = req.user._id;

    const result = await getOwnedStory(storyId, userId);
    if (result.error) {
      return res.status(result.status).json({ message: result.error });
    }

    const { story } = result;
    const mediaResult = validateMediaId(story, mediaId);
    if (mediaResult.error) {
      return res.status(mediaResult.status).json({ message: mediaResult.error });
    }

    const match = { story: story._id, type: "reaction" };
    if (mediaId) {
      match.media = new mongoose.Types.ObjectId(mediaId);
    }

    const reactionStats = await StoryInteraction.aggregate([
      { $match: match },
      { $group: { _id: "$reaction", count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);

    const reactions = reactionStats.map((item) => ({
      reaction: item._id,
      count: item.count,
    }));

    // Single-slide analytics directly from cached media.stats
    if (mediaId) {
      const stats = mediaResult.media.stats || {};
      const totalViews = stats.totalViews || 0;
      const uniqueViewers = stats.uniqueViewers || 0;
      const completedViews = stats.completedCount || 0;
      const completionRate =
        uniqueViewers > 0
          ? Number(((completedViews / uniqueViewers) * 100).toFixed(2))
          : 0;

      return res.status(200).json({
        message: "Slide analytics fetched successfully.",
        storyId,
        mediaId,
        analytics: {
          totalViews,
          uniqueViewers,
          completedViews,
          completionRate,
          reactions,
          replyCount: stats.repliesCount || 0,
        },
      });
    }

    // Overall + Per-slide breakdown directly from cached subdocument stats
    let totalViews = 0;
    let slideViewerCount = 0;
    let completedViews = 0;
    let replyCount = 0;

    const perSlideAnalytics = story.media.map((media) => {
      const stats = media.stats || {};
      const mViews = stats.totalViews || 0;
      const mUnique = stats.uniqueViewers || 0;
      const mCompleted = stats.completedCount || 0;
      const mReplies = stats.repliesCount || 0;

      totalViews += mViews;
      slideViewerCount += mUnique;
      completedViews += mCompleted;
      replyCount += mReplies;

      const slideCompletionRate =
        mUnique > 0 ? Number(((mCompleted / mUnique) * 100).toFixed(2)) : 0;

      return {
        mediaId: media._id,
        url: media.url,
        type: media.type,
        duration: media.duration,
        analytics: {
          totalViews: mViews,
          uniqueViewers: mUnique,
          completedViews: mCompleted,
          completionRate: slideCompletionRate,
          replyCount: mReplies,
        },
      };
    });

    // Distinct viewers across all slides in this multi-slide story
    const uniqueViewerIds = await StoryView.distinct("viewer", {
      story: story._id,
    });

    const overallCompletionRate =
      slideViewerCount > 0
        ? Number(((completedViews / slideViewerCount) * 100).toFixed(2))
        : 0;

    return res.status(200).json({
      message: "Story analytics fetched successfully.",
      storyId,
      analytics: {
        totalViews,
        uniqueViewers: uniqueViewerIds.length,
        completedViews,
        completionRate: overallCompletionRate,
        reactions,
        replyCount,
      },
      slides: perSlideAnalytics,
    });
  } catch (error) {
    console.error("Get story analytics error:", error);
    return res.status(500).json({ message: "Failed to fetch story analytics." });
  }
};

// ========================================
// STORY / SLIDE VIEWERS
// ========================================
export const getStoryViewers = async (req, res) => {
  try {
    const { storyId } = req.params;
    const { mediaId } = req.query;
    const userId = req.user._id;

    const result = await getOwnedStory(storyId, userId);

    if (result.error) {
      return res.status(result.status).json({
        message: result.error,
      });
    }

    const { story } = result;

    const mediaResult = validateMediaId(story, mediaId);

    if (mediaResult.error) {
      return res.status(mediaResult.status).json({
        message: mediaResult.error,
      });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit, 10) || 20),
    );

    const skip = (page - 1) * limit;

    const filter = {
      story: story._id,
      viewer: { $ne: story.user },
    };

    if (mediaId) {
      filter.media = mediaId;
    }

    const [viewers, totalCount] = await Promise.all([
      StoryView.find(filter)
        .populate("viewer", "username fullName profilePicture")
        .sort({ viewedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      StoryView.countDocuments(filter),
    ]);


    return res.status(200).json({
      count: totalCount,
      mediaId: mediaId || null,
      viewers,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalCount / limit),
        totalCount,
        hasMore: page * limit < totalCount,
      },
    });
  } catch (error) {
    console.error("Get story viewers error:", error);

    return res.status(500).json({
      message: "Failed to fetch story viewers.",
    });
  }
};

// ========================================
// STORY / SLIDE REPLIES
// ========================================
export const getStoryReplies = async (req, res) => {
  try {
    const { storyId } = req.params;
    const { mediaId } = req.query;
    const userId = req.user._id;

    const result = await getOwnedStory(storyId, userId);

    if (result.error) {
      return res.status(result.status).json({
        message: result.error,
      });
    }

    const { story } = result;

    const mediaResult = validateMediaId(story, mediaId);

    if (mediaResult.error) {
      return res.status(mediaResult.status).json({
        message: mediaResult.error,
      });
    }

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(req.query.limit, 10) || 20),
    );

    const skip = (page - 1) * limit;

    const filter = {
      story: story._id,
      type: "reply",
    };

    if (mediaId) {
      filter.media = mediaId;
    }

    const [replies, totalCount] = await Promise.all([
      StoryInteraction.find(filter)
        .populate("user", "username fullName profilePicture")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      StoryInteraction.countDocuments(filter),
    ]);

    return res.status(200).json({
      count: totalCount,
      mediaId: mediaId || null,
      replies,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalCount / limit),
        totalCount,
        hasMore: page * limit < totalCount,
      },
    });
  } catch (error) {
    console.error("Get story replies error:", error);

    return res.status(500).json({
      message: "Failed to fetch story replies.",
    });
  }
};

// ========================================
// STORY / SLIDE VIEW TIMELINE
// ========================================
export const getStoryViewTimeline = async (req, res) => {
  try {
    const { storyId } = req.params;
    const { mediaId } = req.query;
    const userId = req.user._id;

    const result = await getOwnedStory(storyId, userId);

    if (result.error) {
      return res.status(result.status).json({
        message: result.error,
      });
    }

    const { story } = result;

    const mediaResult = validateMediaId(story, mediaId);

    if (mediaResult.error) {
      return res.status(mediaResult.status).json({
        message: mediaResult.error,
      });
    }

    const match = {
      story: story._id,
      viewer: { $ne: story.user },
    };

    if (mediaId) {
      match.media = new mongoose.Types.ObjectId(mediaId);
    }

    const timeline = await StoryView.aggregate([
  { $match: match },
  {
    $group: {
      _id: {
        hour: {
          $dateToString: {
            format: "%Y-%m-%d %H:00",
            date: "$viewedAt",
            timezone: "Asia/Kolkata",
          },
        },
        viewer: "$viewer",
      },
      totalViews: { $sum: "$viewCount" },
    },
  },
  {
    $group: {
      _id: "$_id.hour",
      uniqueViewers: { $sum: 1 },
      totalViews: { $sum: "$totalViews" },
    },
  },
  { $sort: { _id: 1 } },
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
      mediaId: mediaId || null,
      timeline,
    });
  } catch (error) {
    console.error("Get story timeline error:", error);

    return res.status(500).json({
      message: "Failed to fetch story view timeline.",
    });
  }
};
