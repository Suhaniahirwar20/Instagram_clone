import User from "../models/userModel.js";
import {
  sendLanguageOtpSms,
  verifyLanguageOtpSms,
} from "../services/twilioService.js";

// Request OTP for a new mobile number
export const requestPhoneOtp = async (req, res) => {
  try {
    const { phoneNumber } = req.body;
    const normalizedPhone = String(phoneNumber || "").replace(/[\s()-]/g, "");

    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone)) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid mobile number with country code.",
      });
    }

    const existingUser = await User.findOne({
      phoneNumber: normalizedPhone,
      _id: { $ne: req.user._id },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message:
          "This mobile number is already associated with another account.",
      });
    }

    await sendLanguageOtpSms(normalizedPhone);

    return res.status(200).json({
      success: true,
      message: "OTP sent successfully.",
    });
  } catch (error) {
    console.error("Request phone OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send OTP. Please try again.",
    });
  }
};

// Verify OTP and save the mobile number
export const verifyPhoneOtp = async (req, res) => {
  try {
    const { phoneNumber, otp } = req.body;

    const normalizedPhone = String(phoneNumber || "").replace(/[\s()-]/g, "");

    if (!/^\+[1-9]\d{7,14}$/.test(normalizedPhone) || !otp) {
      return res.status(400).json({
        success: false,
        message: "A valid mobile number and OTP are required.",
      });
    }

    const verification = await verifyLanguageOtpSms(normalizedPhone, otp);

    if (verification.status !== "approved") {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired OTP.",
      });
    }

    const existingUser = await User.findOne({
      phoneNumber: normalizedPhone,
      _id: { $ne: req.user._id },
    });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message:
          "This mobile number is already associated with another account.",
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      {
        $set: {
          phoneNumber: normalizedPhone,
          phoneNumberVerified: true,
        },
      },
      { new: true, runValidators: true },
    ).select("-password -refreshToken");

    return res.status(200).json({
      success: true,
      message: "Mobile number verified successfully.",
      user,
    });
  } catch (error) {
    console.error("Verify phone OTP error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to verify OTP. Please try again.",
    });
  }
};
