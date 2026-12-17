import User from "../models/userModel.js";
import Post from "../models/postModel.js";
import Like from "../models/likeModel.js";
import {
  ensureUserSubscription,
  reconcileSubscriptionValidity,
  serializeSubscription,
} from "../services/subscriptionService.js";

export const updateProfile = async (req, res) => {
  try {
    const {
      fullName,
      username,
      website,
      bio,
      phoneNumber,
      gender,
    } = req.body;

    // Only allow these fields to be updated
    const allowedFields = {
      fullName,
      username,
      website,
      bio,
      phoneNumber,
      gender,
    };

    const updates = {};

    // Include only fields actually provided
    Object.entries(allowedFields).forEach(([key, value]) => {
      if (value !== undefined) {
        updates[key] = typeof value === "string" ? value.trim() : value;
      }
    });

    // Validate full name
    if (updates.fullName !== undefined && !updates.fullName) {
      return res.status(400).json({
        success: false,
        message: "Full name cannot be empty.",
      });
    }

    // Validate username
    if (updates.username !== undefined && !updates.username) {
      return res.status(400).json({
        success: false,
        message: "Username cannot be empty.",
      });
    }

    // Validate bio length
    if (updates.bio !== undefined && updates.bio.length > 150) {
      return res.status(400).json({
        success: false,
        message: "Bio cannot exceed 150 characters.",
      });
    }

    // Validate gender
    if (
      updates.gender !== undefined &&
      !["male", "female", "other"].includes(updates.gender)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid gender value.",
      });
    }

    // Check whether the username is already taken
    if (updates.username) {
      const existingUser = await User.findOne({
        username: updates.username,
        _id: { $ne: req.user._id },
      });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "This username is already taken.",
        });
      }
    }

    // If phone number changes, require verification again
    if (
      updates.phoneNumber !== undefined &&
      updates.phoneNumber !== req.user.phoneNumber
    ) {
      updates.phoneNumberVerified = false;
    }

    // Update only the authenticated user's profile
    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      },
    ).select("-password -refreshToken");

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      user: updatedUser,
    });
  } catch (error) {
    // Handle duplicate username errors
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This username is already taken.",
      });
    }

    console.error("Profile update error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update profile. Please try again.",
    });
  }
};

export const getProfileByUsername = async (req, res) => {
  try {
    const { username } = req.params;
    const user = await User.findOne({ username }).select(
  "-password -refreshToken",
);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const posts = await Post.find({
      user: user._id,
      isDeleted: false,
    })
      .sort({ createdAt: -1 })
      .lean();

    const postIds = posts.map((post) => post._id);

    const likes = await Like.find({
      post: { $in: postIds },
    }).populate("user", "username fullName profilePicture");

    const likesMap = {};

    likes.forEach((like) => {
      const postId = like.post.toString();

      if (!likesMap[postId]) {
        likesMap[postId] = [];
      }

      likesMap[postId].push(like);
    });

    const postsWithLikes = posts.map((post) => ({
      ...post,
      likes: likesMap[post._id.toString()] || [],
    }));

    let subscription = await ensureUserSubscription(user._id);
    subscription = await reconcileSubscriptionValidity(subscription);

    res.status(200).json({
      success: true,
      user,
      posts: postsWithLikes,
      subscription: serializeSubscription(subscription),
    });
  } catch (error) {
    console.log(error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};