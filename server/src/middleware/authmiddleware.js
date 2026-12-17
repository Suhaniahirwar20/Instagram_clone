import jwt from "jsonwebtoken";
import User from "../models/userModel.js";
import Session from "../models/sessionModel.js";

export const protect = async (req, res, next) => {
  try {
    //  Get access token from Authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Access token required",
      });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Access denied",
      });
    }

    //  Verify access token
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check user ID and session ID inside the token
    if (!decoded.id || !decoded.sid) {
      return res.status(401).json({
        success: false,
        message: "Invalid access token",
      });
    }

    // Check whether the user exists
    const user = await User.findById(decoded.id).select(
      "-password -refreshToken",
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
      });
    }

    if (user.isSuspended) {
      return res.status(403).json({
        success: false,
        message: "Your account has been suspended by an administrator.",
      });
    }

    //Check whether the session is active in database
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

    // 6. Attach user and session ID to request
    req.user = user;
    req.sessionId = session._id;

    // 7. Allow request to continue
    next();
  } catch (error) {
    console.error("Authentication error:", error);

    return res.status(401).json({
      success: false,
      message: "Invalid or expired access token",
    });
  }
};
