import jwt from "jsonwebtoken";

export const generateAccessToken = (userId, sessionId) => {
  return jwt.sign(
    { id: userId, sid: sessionId },
    process.env.JWT_SECRET,
    { expiresIn: "1h" }
  );
};

export const generateRefreshToken = (userId, sessionId) => {
  return jwt.sign(
    { id: userId, sid: sessionId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: "7d" }
  );
};