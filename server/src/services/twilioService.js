import twilio from "twilio";

const getTwilioClient = () => {
  const { TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN } = process.env;

  if (!TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN) {
    throw new Error("Twilio Account SID or Auth Token is missing.");
  }

  if (!process.env.TWILIO_VERIFY_SERVICE_SID) {
    throw new Error("Twilio Verify Service SID is missing.");
  }

  return twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
};

// Send OTP through SMS
export const sendLanguageOtpSms = async (phoneNumber) => {
  const client = getTwilioClient();

  const verification = await client.verify.v2
    .services(process.env.TWILIO_VERIFY_SERVICE_SID)
    .verifications.create({
      to: phoneNumber,
      channel: "sms",
    });

  return verification;
};

// Verify OTP received through SMS
export const verifyLanguageOtpSms = async (phoneNumber, otp) => {
  const client = getTwilioClient();

  const verificationCheck = await client.verify.v2
    .services(process.env.TWILIO_VERIFY_SERVICE_SID)
    .verificationChecks.create({
      to: phoneNumber,
      code: otp,
    });

  return verificationCheck;
};
