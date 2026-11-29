import "dotenv/config";
import { sendOtpEmail } from "./services/emailService.js";

const testEmail = async () => {
  try {
    await sendOtpEmail("suhaniahirwar96@gmail.com", "123456");
    console.log("Test email sent successfully!");
  } catch (error) {
    console.log("Test failed:", error.message);
  }
};

testEmail();