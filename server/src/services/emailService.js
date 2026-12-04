import { createEmailTransporter } from "../config/email.js";

export const sendOtpEmail = async (to, otp) => {
  try {
    const transporter = createEmailTransporter();

    const mailOptions = {
      from: `"InstAI Security" <${process.env.EMAIL_USER}>`,
      to: to,
      subject: "Your InstAI Login Verification Code",

      text: `Your InstAI login OTP is ${otp}. It is valid for 5 minutes. Do not share this code with anyone.`,

      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2>InstAI Login Verification</h2>

          <p>Use the following OTP to complete your login:</p>

          <h1 style="letter-spacing: 5px;">${otp}</h1>

          <p>This OTP is valid for 5 minutes.</p>

          <p>Please do not share this code with anyone.</p>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);

    console.log("OTP email sent successfully:", info.messageId);

    return info;
  } catch (error) {
    console.error("OTP email sending failed:", error.message);
    throw error;
  }
};

export const sendLanguageOtpEmail = async (to, otp, languageName) => {
  try {
    const transporter = createEmailTransporter();

    const mailOptions = {
      from: `"InstAI Security" <${process.env.EMAIL_USER}>`,
      to,
      subject: "InstAI Language Change Verification",

      text: `Your OTP to change your InstAI language to ${languageName} is ${otp}. It is valid for 5 minutes. Do not share this code with anyone.`,

      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px;">
          <h2>InstAI Language Verification</h2>

          <p>You requested to change your preferred language to <strong>${languageName}</strong>.</p>

          <p>Use the following OTP to verify your request:</p>

          <h1 style="letter-spacing: 5px;">${otp}</h1>

          <p>This OTP is valid for 5 minutes.</p>

          <p>Please do not share this code with anyone.</p>
        </div>
      `,
    };

    const info = await transporter.sendMail(mailOptions);

    console.log("Language OTP email sent successfully:", info.messageId);

    return info;
  } catch (error) {
    console.error("Language OTP email sending failed:", error.message);
    throw error;
  }
};
