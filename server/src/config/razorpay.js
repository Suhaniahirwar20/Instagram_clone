import Razorpay from "razorpay";

let cachedClient = null;
let cachedKeyPair = "";

export const getRazorpayPublicKey = () => process.env.RAZORPAY_KEY_ID || "";

export const getRazorpayClient = () => {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    throw new Error(
      "Razorpay credentials (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET) are missing in .env",
    );
  }

  const keyPair = `${keyId}:${keySecret}`;
  if (!cachedClient || cachedKeyPair !== keyPair) {
    cachedClient = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
    cachedKeyPair = keyPair;
  }

  return cachedClient;
};
