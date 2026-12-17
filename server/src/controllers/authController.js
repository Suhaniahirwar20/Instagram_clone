import mongoose from "mongoose";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import User from "../models/userModel.js";
import Post from "../models/postModel.js";
import Like from "../models/likeModel.js";
import LoginHistory from "../models/loginHistoryModel.js";
import Session from "../models/sessionModel.js";
import Otp from "../models/otpModel.js";

import { sendOtpEmail } from "../services/emailService.js";
import {
  ensureUserSubscription,
  reconcileSubscriptionValidity,
  serializeSubscription,
} from "../services/subscriptionService.js";
import { getDeviceInfo } from "../utils/deviceInfo.js";
import { generateOtp, hashOtp, verifyOtpHash } from "../utils/otpUtils.js";

const refreshCookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/api/auth",
};

import {
  generateAccessToken,
  generateRefreshToken,
} from "../utils/generateToken.js";

// Reusable function to save login activity
const recordLoginAttempt = async (
  req,
  { userId = null, status, failureReason = null },
) => {
  try {
    const deviceInfo = getDeviceInfo(req);

    await LoginHistory.create({
      userId,
      browser: deviceInfo.browser,
      operatingSystem: deviceInfo.operatingSystem,
      deviceType: deviceInfo.deviceType,
      ipAddress: req.ip || "Unknown",
      status,
      failureReason,
      loginAt: new Date(),
    });
  } catch (error) {
    console.error("Login history recording failed:", error.message);
  }
};

const createUserSession = async (user, req) => {
  const deviceInfo = getDeviceInfo(req);

  // Generate a new session ID
  const sessionId = new mongoose.Types.ObjectId();

  // Generate tokens linked to this session
  const accessToken = generateAccessToken(user._id, sessionId);
  const refreshToken = generateRefreshToken(user._id, sessionId);

  // Hash the refresh token before storing it
  const refreshTokenHash = await bcrypt.hash(refreshToken, 10);

  // Save session in database
  const session = await Session.create({
    _id: sessionId,
    userId: user._id,
    refreshTokenHash,
    browser: deviceInfo.browser,
    operatingSystem: deviceInfo.operatingSystem,
    deviceType: deviceInfo.deviceType,
    ipAddress: req.ip || "Unknown",
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });

  return { session, accessToken, refreshToken };
};

export const register = async (req, res) => {
  try {
    const { username, fullName, email, password, profilePicture } = req.body;

    // Validate required fields
    if (!username || !fullName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // Normalize input
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedUsername = username.trim();

    // Check existing user
    const existingUser = await User.findOne({
      $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already exists",
      });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await User.create({
      username: normalizedUsername,
      fullName: fullName.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      profilePicture,
    });

    // Assign default Free Plan subscription
    const subscription = await ensureUserSubscription(user._id);

    // Create a session and generate tokens
    const { accessToken, refreshToken } = await createUserSession(user, req);

    // Record successful authentication
    await recordLoginAttempt(req, {
      userId: user._id,
      status: "Success",
    });

    // Set refresh token cookie
    res.cookie("refreshToken", refreshToken, refreshCookieOptions);

    // Exclude sensitive fields
    const safeUser = {
      _id: user._id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role || "USER",
      profilePicture: user.profilePicture,
      subscription: serializeSubscription(subscription),
    };

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      accessToken,
      user: safeUser,
    });
  } catch (error) {
    console.error("Registration error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "ALL fields are required",
      });
    }
    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+password");

    if (!user) {
      await recordLoginAttempt(req, {
        status: "Failed",
        failureReason: "Invalid email",
      });

      return res.status(400).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      await recordLoginAttempt(req, {
        userId: user._id,
        status: "Failed",
        failureReason: "Incorrect password",
      });

      return res.status(400).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Detect browser, operating system and device
    const deviceInfo = getDeviceInfo(req);

    // Temporary testing log
    console.log("Login device information:", deviceInfo);

    // Restrict mobile login to 10 AM - 1 PM server time
    if (deviceInfo.deviceType === "Mobile") {
      const currentHour = Number(
        new Intl.DateTimeFormat("en-IN", {
          timeZone: "Asia/Kolkata",
          hour: "2-digit",
          hourCycle: "h23",
        }).format(new Date()),
      );

      if (currentHour < 10 || currentHour >= 13) {
        await recordLoginAttempt(req, {
          userId: user._id,
          status: "Failed",
          failureReason: "Mobile login outside allowed time",
        });

        return res.status(403).json({
          success: false,
          message: "Mobile login is allowed only between 10 AM and 1 PM.",
        });
      }
    }

    // If browser is Chrome, require OTP
    if (deviceInfo.browser === "Chrome") {
      // Remove any older unused OTPs for this user
      await Otp.deleteMany({
        userId: user._id,
        isUsed: false,
      });

      // Generate a new OTP
      const otp = generateOtp();

      const now = new Date();

      const otpRecord = await Otp.create({
        userId: user._id,
        otpHash: hashOtp(otp),

        // OTP is valid for 5 minutes
        expiresAt: new Date(now.getTime() + 5 * 60 * 1000),

        // Entire login challenge is valid for 10 minutes
        challengeExpiresAt: new Date(now.getTime() + 10 * 60 * 1000),

        attempts: 0,
        maxAttempts: 5,

        resendCount: 0,
        maxResends: 3,

        // First resend is allowed after 60 seconds
        nextResendAt: new Date(now.getTime() + 60 * 1000),

        isUsed: false,
      });

      try {
        // Send OTP to the user's registered email
        await sendOtpEmail(user.email, otp);
      } catch (emailError) {
        // Delete the OTP if email delivery fails
        await Otp.deleteOne({ _id: otpRecord._id });

        await recordLoginAttempt(req, {
          userId: user._id,
          status: "Failed",
          failureReason: "OTP email could not be sent",
        });

        return res.status(500).json({
          success: false,
          message: "Unable to send verification email. Please try again.",
        });
      }
      // No access or refresh token is issued yet!
      return res.status(200).json({
        success: true,
        requiresOTP: true,
        otpId: otpRecord._id,
        message: "OTP sent to your registered email.",
      });
    }

    let subscription = await ensureUserSubscription(user._id);
    subscription = await reconcileSubscriptionValidity(subscription);

    const { accessToken, refreshToken } = await createUserSession(user, req);

    await recordLoginAttempt(req, {
      userId: user._id,
      status: "Success",
    });

    // Set refresh token cookie
    res.cookie("refreshToken", refreshToken, refreshCookieOptions);

    // Exclude sensitive fields
    const safeUser = {
      _id: user._id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role || "USER",
      profilePicture: user.profilePicture,
      subscription: serializeSubscription(subscription),
    };

    res.status(200).json({
      success: true,
      message: "User logged in successfully",
      user: safeUser,
      accessToken,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const verifyOtp = async (req, res) => {
  try {
    const { otpId, otp } = req.body;

    // Validate input
    if (
      !otpId ||
      !mongoose.isValidObjectId(otpId) ||
      !otp ||
      !/^\d{6}$/.test(otp)
    ) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 6-digit OTP.",
      });
    }

    //  Find the OTP challenge
    const otpRecord = await Otp.findById(otpId);

    if (!otpRecord || otpRecord.isUsed) {
      return res.status(400).json({
        success: false,
        message: "Invalid or already used OTP request.",
      });
    }

    const now = new Date();

    if (otpRecord.challengeExpiresAt <= now) {
      await recordLoginAttempt(req, {
        userId: otpRecord.userId,
        status: "Failed",
        failureReason: "Login verification expired",
      });
      return res.status(400).json({
        success: false,
        message: "Login verification expired. Please log in again.",
      });
    }

    // Check expiration
    if (otpRecord.expiresAt <= now) {
      await recordLoginAttempt(req, {
        userId: otpRecord.userId,
        status: "Failed",
        failureReason: "OTP expired",
      });

      return res.status(400).json({
        success: false,
        message: "OTP has expired. Please log in again.",
      });
    }

    // Check current OTP attempt limit
    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      await recordLoginAttempt(req, {
        userId: otpRecord.userId,
        status: "Failed",
        failureReason: "Maximum OTP attempts reached",
      });

      return res.status(429).json({
        success: false,
        message: "Maximum attempts reached. Please request a new OTP.",
      });
    }

    // Check total attempt limit
    if (otpRecord.totalAttempts >= otpRecord.maxTotalAttempts) {
      await recordLoginAttempt(req, {
        userId: otpRecord.userId,
        status: "Failed",
        failureReason: "Maximum total verification attempts reached",
      });

      return res.status(429).json({
        success: false,
        message: "Maximum verification attempts reached. Please log in again.",
      });
    }

    // Verify the entered OTP against the stored hash
    const isOtpCorrect = verifyOtpHash(otp, otpRecord.otpHash);

    // Handle incorrect OTP
    if (!isOtpCorrect) {
      const updatedRecord = await Otp.findOneAndUpdate(
        {
          _id: otpId,
          isUsed: false,
          otpHash: otpRecord.otpHash,
          expiresAt: { $gt: now },
          challengeExpiresAt: { $gt: now },
          $expr: {
            $and: [
              { $lt: ["$attempts", "$maxAttempts"] },
              { $lt: ["$totalAttempts", "$maxTotalAttempts"] },
            ],
          },
        },
        {
          $inc: {
            attempts: 1,
            totalAttempts: 1,
          },
        },
        { new: true },
      );

      if (!updatedRecord) {
        return res.status(429).json({
          success: false,
          message: "OTP is no longer valid. Please log in again.",
        });
      }

      await recordLoginAttempt(req, {
        userId: otpRecord.userId,
        status: "Failed",
        failureReason: "Incorrect OTP",
      });

      const remainingAttempts =
        updatedRecord.maxAttempts - updatedRecord.attempts;

      const remainingTotalAttempts =
        updatedRecord.maxTotalAttempts - updatedRecord.totalAttempts;

      return res.status(400).json({
        success: false,
        message: "Incorrect OTP.",
        remainingAttempts,
        remainingTotalAttempts,
      });
    }

    // Find the user linked to this OTP
    const user = await User.findById(otpRecord.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    let subscription = await ensureUserSubscription(user._id);
subscription = await reconcileSubscriptionValidity(subscription);

    // Mark OTP as used only if it is still valid and unused.
    // This prevents the same OTP from being consumed twice.
    const consumedOtp = await Otp.findOneAndUpdate(
      {
        _id: otpId,
        isUsed: false,
        otpHash: otpRecord.otpHash,
        expiresAt: { $gt: new Date() },
        challengeExpiresAt: { $gt: new Date() },
        $expr: {
          $and: [
            { $lt: ["$attempts", "$maxAttempts"] },
            { $lt: ["$totalAttempts", "$maxTotalAttempts"] },
          ],
        },
      },
      { $set: { isUsed: true } },
      { new: true },
    );

    if (!consumedOtp) {
      return res.status(400).json({
        success: false,
        message: "OTP is no longer valid. Please log in again.",
      });
    }

    const { accessToken, refreshToken } = await createUserSession(user, req);
    await recordLoginAttempt(req, {
      userId: user._id,
      status: "Success",
    });

    res.cookie("refreshToken", refreshToken, refreshCookieOptions);

    const safeUser = {
      _id: user._id,
      username: user.username,
      fullName: user.fullName,
      email: user.email,
      role: user.role || "USER",
      profilePicture: user.profilePicture,
      subscription: serializeSubscription(subscription),
    };

    return res.status(200).json({
      success: true,
      message: "OTP verified. Login successful.",
      user: safeUser,
      accessToken,
    });
  } catch (error) {
    console.error("OTP verification error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify OTP. Please try again.",
    });
  }
};

export const resendOtp = async (req, res) => {
  try {
    const { otpId } = req.body;

    // Validate OTP request ID
    if (!otpId || !mongoose.isValidObjectId(otpId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP request.",
      });
    }

    const now = new Date();

    // Find existing OTP challenge
    const existingOtp = await Otp.findById(otpId);

    if (!existingOtp || existingOtp.isUsed) {
      return res.status(400).json({
        success: false,
        message: "OTP request is invalid. Please log in again.",
      });
    }

    // Check overall challenge expiration
    if (existingOtp.challengeExpiresAt <= now) {
      return res.status(400).json({
        success: false,
        message: "Login verification expired. Please log in again.",
      });
    }

    // Check total attempt limit
    if (existingOtp.totalAttempts >= existingOtp.maxTotalAttempts) {
      return res.status(429).json({
        success: false,
        message: "Maximum verification attempts reached. Please log in again.",
      });
    }

    // Check resend limit
    if (existingOtp.resendCount >= existingOtp.maxResends) {
      return res.status(429).json({
        success: false,
        message: "Maximum OTP resend limit reached. Please log in again.",
      });
    }

    // Check resend cooldown
    if (existingOtp.nextResendAt > now) {
      const remainingSeconds = Math.ceil(
        (existingOtp.nextResendAt - now) / 1000,
      );

      return res.status(429).json({
        success: false,
        message: `Please wait ${remainingSeconds} seconds before requesting another OTP.`,
        remainingSeconds,
      });
    }

    // Find the user
    const user = await User.findById(existingOtp.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    // Generate a new OTP
    const newOtp = generateOtp();

    // Update the existing OTP challenge atomically
    const updatedOtp = await Otp.findOneAndUpdate(
      {
        _id: otpId,
        isUsed: false,
        challengeExpiresAt: { $gt: now },
        nextResendAt: { $lte: now },
        $expr: {
          $and: [
            { $lt: ["$resendCount", "$maxResends"] },
            { $lt: ["$totalAttempts", "$maxTotalAttempts"] },
          ],
        },
      },
      {
        $set: {
          otpHash: hashOtp(newOtp),
          expiresAt: new Date(now.getTime() + 5 * 60 * 1000),
          nextResendAt: new Date(now.getTime() + 60 * 1000),

          // Reset only current OTP attempts
          attempts: 0,
        },
        $inc: {
          resendCount: 1,
        },
      },
      { new: true },
    );

    if (!updatedOtp) {
      return res.status(429).json({
        success: false,
        message: "Unable to resend OTP. Please try again.",
      });
    }

    // Send new OTP to registered email
    try {
      await sendOtpEmail(user.email, newOtp);
    } catch (emailError) {
      console.error("Resend OTP email error:", emailError.message);

      await recordLoginAttempt(req, {
        userId: user._id,
        status: "Failed",
        failureReason: "Resent OTP email could not be sent",
      });

      return res.status(500).json({
        success: false,
        message: "Unable to send OTP email. Please try again later.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "A new OTP has been sent to your registered email.",
      resendCount: updatedOtp.resendCount,
      remainingResends: updatedOtp.maxResends - updatedOtp.resendCount,
      nextResendAt: updatedOtp.nextResendAt,
    });
  } catch (error) {
    console.error("Resend OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to resend OTP. Please try again.",
    });
  }
};

export const logout = async (req, res) => {
  try {
    // Revoke only the current login session
    await Session.findOneAndUpdate(
      {
        _id: req.sessionId,
        userId: req.user._id,
        isRevoked: false,
      },
      {
        $set: {
          isRevoked: true,
          revokedAt: new Date(),
        },
      },
    );

    // Clear refresh token cookie from the browser
    res.clearCookie("refreshToken", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/api/auth",
    });

    return res.status(200).json({
      success: true,
      message: "User logged out successfully",
    });
  } catch (error) {
    console.error("Logout error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to log out. Please try again.",
    });
  }
};

export const me = async (req, res) => {
  try {
    // Prevent the browser from caching user account information.
    res.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
    res.set("Pragma", "no-cache");
    res.set("Expires", "0");

    let subscription = await ensureUserSubscription(req.user._id);
    subscription = await reconcileSubscriptionValidity(subscription);
    const serializedSub = serializeSubscription(subscription);
    const userPayload =
      typeof req.user.toObject === "function"
        ? req.user.toObject()
        : { ...req.user };

    return res.status(200).json({
      success: true,
      user: {
        ...userPayload,
        subscription: serializedSub,
      },
      subscription: serializedSub,
    });
  } catch (error) {
    console.error("Get current user error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

export const refreshAccessToken = async (req, res) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token missing. Please log in again.",
      });
    }

    // 1. Verify the refresh JWT
    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

    if (!decoded.id || !decoded.sid) {
      return res.status(401).json({
        success: false,
        message: "Invalid refresh token.",
      });
    }

    // 2. Find the active session
    const session = await Session.findOne({
      _id: decoded.sid,
      userId: decoded.id,
      isRevoked: false,
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      return res.status(401).json({
        success: false,
        message: "Session expired or revoked. Please log in again.",
      });
    }

    // 3. Compare the refresh token with its stored hash
    const isTokenValid = await bcrypt.compare(
      refreshToken,
      session.refreshTokenHash,
    );

    if (!isTokenValid) {
      return res.status(401).json({
        success: false,
        message: "Invalid refresh token. Please log in again.",
      });
    }

    // 4. Generate new tokens
    const newAccessToken = generateAccessToken(decoded.id, decoded.sid);

    const newRefreshToken = generateRefreshToken(decoded.id, decoded.sid);

    // 5. Hash the new refresh token before storing it
    const newRefreshTokenHash = await bcrypt.hash(newRefreshToken, 10);

    // 6. Atomically replace the old refresh token hash
    const updatedSession = await Session.findOneAndUpdate(
      {
        _id: session._id,
        userId: decoded.id,
        refreshTokenHash: session.refreshTokenHash,
        isRevoked: false,
        expiresAt: { $gt: new Date() },
      },
      {
        $set: {
          refreshTokenHash: newRefreshTokenHash,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      },
      { new: true },
    );

    if (!updatedSession) {
      return res.status(401).json({
        success: false,
        message:
          "Refresh token already used or session expired. Please log in again.",
      });
    }

    // 7. Send the new refresh token in the HttpOnly cookie
    res.cookie("refreshToken", newRefreshToken, refreshCookieOptions);

    // 8. Return the new access token
    return res.status(200).json({
      success: true,
      message: "Access token refreshed successfully.",
      accessToken: newAccessToken,
    });
  } catch (error) {
    console.error("Refresh token error:", error.message);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired refresh token. Please log in again.",
    });
  }
};

export const getLoginHistory = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = 20;
    const skip = (page - 1) * limit;

    const [history, total] = await Promise.all([
      LoginHistory.find({ userId: req.user._id })
        .select("-__v")
        .sort({ loginAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      LoginHistory.countDocuments({ userId: req.user._id }),
    ]);

    return res.status(200).json({
      success: true,
      history,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error) {
    console.error("Login history fetch error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch login history.",
    });
  }
};
