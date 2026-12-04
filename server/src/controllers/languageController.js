import mongoose from "mongoose";
import User from "../models/userModel.js";
import LanguageOTP from "../models/languageOtpModel.js";
import { sendLanguageOtpEmail } from "../services/emailService.js";
import { generateOtp, hashOtp, verifyOtpHash } from "../utils/otpUtils.js";

const supportedLanguages = ["en", "es", "hi", "pt", "zh", "fr"];

const languageNames = {
  en: "English",
  es: "Spanish",
  hi: "Hindi",
  pt: "Portuguese",
  zh: "Chinese",
  fr: "French",
};

// Request OTP for language change
export const requestLanguageOtp = async (req, res) => {
  try {
    const { language } = req.body;
    const userId = req.user._id;

    if (!supportedLanguages.includes(language)) {
      return res.status(400).json({
        success: false,
        message: "Unsupported language.",
      });
    }

    // SMS is not configured yet.
    if (language !== "fr") {
      return res.status(503).json({
        success: false,
        message:
          "Mobile OTP service is not configured yet. Please try French email verification.",
      });
    }

    // Prevent requesting the current language again
    if (req.user.language === language) {
      console.log("Backend language check:", {
        requestedLanguage: language,
        savedLanguage: req.user.language,
      });
      return res.status(400).json({
        success: false,
        message: "This language is already selected.",
      });
    }

    // Remove previous unused language OTP challenges
    await LanguageOTP.deleteMany({
      userId,
      isUsed: false,
    });

    const otp = generateOtp();
    const now = new Date();

    const otpRecord = await LanguageOTP.create({
      userId,
      language,
      deliveryMethod: "email",
      otpHash: hashOtp(otp),
      expiresAt: new Date(now.getTime() + 5 * 60 * 1000),
      challengeExpiresAt: new Date(now.getTime() + 10 * 60 * 1000),
      attempts: 0,
      maxAttempts: 5,
      totalAttempts: 0,
      maxTotalAttempts: 10,
      resendCount: 0,
      maxResends: 3,
      nextResendAt: new Date(now.getTime() + 60 * 1000),
      isUsed: false,
    });

    try {
      await sendLanguageOtpEmail(req.user.email, otp, languageNames[language]);
    } catch (emailError) {
      await LanguageOTP.deleteOne({ _id: otpRecord._id });

      return res.status(500).json({
        success: false,
        message: "Unable to send OTP email. Please try again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Language verification OTP sent to your email.",
      otpId: otpRecord._id,
      deliveryMethod: "email",
    });
  } catch (error) {
    console.error("Request language OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to request language verification.",
    });
  }
};

// Verify OTP and apply selected language
export const verifyLanguageOtp = async (req, res) => {
  try {
    const { otpId, otp } = req.body;
    const userId = req.user._id;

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

    const now = new Date();

    const otpRecord = await LanguageOTP.findOne({
      _id: otpId,
      userId,
      isUsed: false,
    });

    if (!otpRecord) {
      return res.status(400).json({
        success: false,
        message: "Invalid or already used OTP request.",
      });
    }

    if (otpRecord.challengeExpiresAt <= now || otpRecord.expiresAt <= now) {
      return res.status(400).json({
        success: false,
        message: "OTP expired. Please request a new one.",
      });
    }

    if (
      otpRecord.attempts >= otpRecord.maxAttempts ||
      otpRecord.totalAttempts >= otpRecord.maxTotalAttempts
    ) {
      return res.status(429).json({
        success: false,
        message: "Maximum OTP attempts reached. Request a new OTP.",
      });
    }

    const isCorrect = verifyOtpHash(otp, otpRecord.otpHash);

    // Incorrect OTP: increment attempt counters
    if (!isCorrect) {
      const updatedOtp = await LanguageOTP.findOneAndUpdate(
        {
          _id: otpId,
          userId,
          isUsed: false,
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

      if (!updatedOtp) {
        return res.status(429).json({
          success: false,
          message: "OTP is no longer valid. Request a new one.",
        });
      }

      return res.status(400).json({
        success: false,
        message: "Incorrect OTP.",
        remainingAttempts: updatedOtp.maxAttempts - updatedOtp.attempts,
        remainingTotalAttempts:
          updatedOtp.maxTotalAttempts - updatedOtp.totalAttempts,
      });
    }

    // Consume OTP only once
    const consumedOtp = await LanguageOTP.findOneAndUpdate(
      {
        _id: otpId,
        userId,
        isUsed: false,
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
        message: "OTP is no longer valid. Request a new one.",
      });
    }

    // Apply language only after successful OTP verification
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { $set: { language: consumedOtp.language } },
      { new: true, runValidators: true },
    ).select("-password -refreshToken");

    if (!updatedUser) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Language updated successfully.",
      language: updatedUser.language,
      user: updatedUser,
    });
  } catch (error) {
    console.error("Verify language OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify language OTP.",
    });
  }
};

// Resend language OTP
export const resendLanguageOtp = async (req, res) => {
  try {
    const { otpId } = req.body;
    const userId = req.user._id;
    const now = new Date();

    if (!otpId || !mongoose.isValidObjectId(otpId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP request.",
      });
    }

    const existingOtp = await LanguageOTP.findOne({
      _id: otpId,
      userId,
      isUsed: false,
    });

    if (!existingOtp) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP request.",
      });
    }

    if (existingOtp.challengeExpiresAt <= now) {
      return res.status(400).json({
        success: false,
        message: "Verification session expired. Start again.",
      });
    }

    if (existingOtp.totalAttempts >= existingOtp.maxTotalAttempts) {
      return res.status(429).json({
        success: false,
        message: "Maximum verification attempts reached.",
      });
    }

    if (existingOtp.resendCount >= existingOtp.maxResends) {
      return res.status(429).json({
        success: false,
        message: "Maximum OTP resend limit reached.",
      });
    }

    if (existingOtp.nextResendAt > now) {
      const remainingSeconds = Math.ceil(
        (existingOtp.nextResendAt - now) / 1000,
      );

      return res.status(429).json({
        success: false,
        message: `Please wait ${remainingSeconds} seconds before resending OTP.`,
        remainingSeconds,
      });
    }

    const newOtp = generateOtp();

    const updatedOtp = await LanguageOTP.findOneAndUpdate(
      {
        _id: otpId,
        userId,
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
          attempts: 0,
        },
        $inc: { resendCount: 1 },
      },
      { new: true },
    );

    if (!updatedOtp) {
      return res.status(429).json({
        success: false,
        message: "Unable to resend OTP. Please try again.",
      });
    }

    try {
      await sendLanguageOtpEmail(
        req.user.email,
        newOtp,
        languageNames[updatedOtp.language],
      );
    } catch (emailError) {
      console.error("Resend language OTP email failed:", emailError.message);

      return res.status(500).json({
        success: false,
        message: "Unable to send OTP email. Please try again.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "A new language OTP was sent to your email.",
      remainingResends: updatedOtp.maxResends - updatedOtp.resendCount,
      nextResendAt: updatedOtp.nextResendAt,
    });
  } catch (error) {
    console.error("Resend language OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to resend language OTP.",
    });
  }
};
