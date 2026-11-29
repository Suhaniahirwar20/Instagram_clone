import crypto from "crypto";

// Generate a secure 6-digit OTP
export const generateOtp = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

// Hash the OTP before saving it to MongoDB
export const hashOtp = (otp) => {
  return crypto
    .createHmac("sha256", process.env.OTP_SECRET)
    .update(otp)
    .digest("hex");
};

// Compare the entered OTP with the stored hash
export const verifyOtpHash = (otp, storedHash) => {
  const enteredHash = hashOtp(otp);

  const enteredBuffer = Buffer.from(enteredHash, "hex");
  const storedBuffer = Buffer.from(storedHash, "hex");

  if (enteredBuffer.length !== storedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(enteredBuffer, storedBuffer);
};
