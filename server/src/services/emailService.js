import { createEmailTransporter, getSenderAddress } from "../config/email.js";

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

const formatDateIST = (dateValue) => {
  if (!dateValue) return "N/A";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(dateValue));
};

export const sendSubscriptionInvoiceEmail = async (
  to,
  {
    fullName = "Creator",
    invoiceId,
    transactionId,
    planName,
    amountPaidInr,
    planStartDate,
    planValidUntil,
    nextRenewalDate,
  },
) => {
  try {
    const transporter = createEmailTransporter();
    const sender = getSenderAddress();
    const formattedStart = formatDateIST(planStartDate);
    const formattedValidUntil = formatDateIST(planValidUntil);
    const formattedRenewal = formatDateIST(nextRenewalDate);
    const clientUrl = (
      process.env.CLIENT_URL || "http://localhost:3000"
    ).replace(/\/+$/, "");

    const mailOptions = {
      from: `"InstAI Billing" <${sender}>`,
      to,
      subject: `InstAI Payment Receipt (${invoiceId}) — ${planName}`,
      text: [
        `Hi ${fullName},`,
        `Thank you for subscribing to ${planName} on InstAI!`,
        `Invoice ID: ${invoiceId}`,
        `Transaction ID: ${transactionId}`,
        `Subscribed Plan: ${planName}`,
        `Amount Paid: ₹${amountPaidInr}`,
        `Plan Validity: ${formattedStart} – ${formattedValidUntil}`,
        `Next Renewal Date: ${formattedRenewal}`,
      ].join("\n"),
      html: `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8" />
          <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          <title>InstAI Payment Invoice</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #fafafa; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #262626;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#fafafa" style="background-color: #fafafa; padding: 32px 12px;">
            <tr>
              <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#ffffff" style="max-width: 580px; background-color: #ffffff; border: 1px solid #dbdbdb; border-radius: 16px; overflow: hidden;">
                  
                  <!-- Instagram Signature Gradient Header -->
                  <tr>
                    <td bgcolor="#dc2743" style="background: linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%); padding: 28px 32px; text-align: center;">
                      <div style="font-size: 26px; font-weight: 800; letter-spacing: -0.5px; color: #ffffff; margin: 0;">
                        InstAI
                      </div>
                      <div style="font-size: 12px; font-weight: 600; letter-spacing: 1.2px; text-transform: uppercase; color: rgba(255, 255, 255, 0.92); margin-top: 6px;">
                        Membership &amp; Billing Receipt
                      </div>
                    </td>
                  </tr>

                  <!-- Greeting & Paid Status -->
                  <tr>
                    <td style="padding: 28px 32px 12px 32px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                        <tr>
                          <td style="font-size: 18px; font-weight: 700; color: #111111;">
                            Payment Confirmed
                          </td>
                          <td align="right">
                            <span style="display: inline-block; background-color: #e7f3ff; color: #0095f6; border: 1px solid #b3d9ff; font-size: 11px; font-weight: 700; letter-spacing: 0.6px; padding: 4px 12px; border-radius: 999px;">
                              ✓ PAID
                            </span>
                          </td>
                        </tr>
                      </table>

                      <p style="margin: 14px 0 0 0; font-size: 14px; line-height: 1.6; color: #262626;">
                        Hi <strong>${fullName}</strong>, thank you for upgrading! Your <strong>${planName}</strong> membership is now active and ready to use.
                      </p>
                    </td>
                  </tr>

                  <!-- Highlighted Plan & Amount Card -->
                  <tr>
                    <td style="padding: 12px 32px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" bgcolor="#fafafa" style="background-color: #fafafa; border: 1px solid #efefef; border-radius: 12px; padding: 16px 20px;">
                        <tr>
                          <td>
                            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #8e8e8e;">
                              Active Plan
                            </div>
                            <div style="font-size: 17px; font-weight: 700; color: #111111; margin-top: 4px;">
                              ${planName}
                            </div>
                          </td>
                          <td align="right">
                            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.8px; color: #8e8e8e;">
                              Total Paid
                            </div>
                            <div style="font-size: 22px; font-weight: 800; color: #0095f6; margin-top: 2px;">
                              ₹${amountPaidInr}
                            </div>
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- Invoice Details Table -->
                  <tr>
                    <td style="padding: 8px 32px 20px 32px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="font-size: 13.5px; border-collapse: collapse;">
                        <tr>
                          <td style="padding: 12px 0; border-bottom: 1px solid #efefef; color: #737373;">
                            Invoice ID
                          </td>
                          <td style="padding: 12px 0; border-bottom: 1px solid #efefef; text-align: right; font-weight: 600; color: #111111; font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;">
                            ${invoiceId}
                          </td>
                        </tr>
                        <tr>
                          <td style="padding: 12px 0; border-bottom: 1px solid #efefef; color: #737373;">
                            Transaction ID
                          </td>
                          <td style="padding: 12px 0; border-bottom: 1px solid #efefef; text-align: right; color: #262626; font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace; font-size: 12.5px;">
                            ${transactionId}
                          </td>
                        </tr>
                        <tr>
                          <td style="padding: 12px 0; border-bottom: 1px solid #efefef; color: #737373;">
                            Validity Period
                          </td>
                          <td style="padding: 12px 0; border-bottom: 1px solid #efefef; text-align: right; font-weight: 600; color: #111111;">
                            ${formattedStart} – ${formattedValidUntil}
                          </td>
                        </tr>
                        <tr>
                          <td style="padding: 12px 0; color: #737373;">
                            Next Renewal Date
                          </td>
                          <td style="padding: 12px 0; text-align: right; font-weight: 600; color: #111111;">
                            ${formattedRenewal}
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>

                  <!-- CTA Button -->
                  <tr>
                    <td align="center" style="padding: 4px 32px 28px 32px;">
                      <a href="${clientUrl}/subscription" target="_blank" style="display: inline-block; background-color: #0095f6; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 28px; border-radius: 8px;">
                        View Subscription &amp; Invoices
                      </a>
                    </td>
                  </tr>

                  <!-- Footer -->
                  <tr>
                    <td bgcolor="#fafafa" style="background-color: #fafafa; border-top: 1px solid #efefef; padding: 18px 32px; text-align: center; font-size: 12px; color: #8e8e8e; line-height: 1.5;">
                      This is an automated billing receipt from <strong>InstAI</strong>.<br />
                      Manage your membership anytime in your account settings.
                    </td>
                  </tr>

                </table>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log("Subscription invoice email sent:", {
      to,
      accepted: info.accepted,
      messageId: info.messageId,
    });
    return info;
  } catch (error) {
    console.error("Subscription invoice email sending failed:", error.message);
    throw error;
  }
};

export const sendScheduledPostPublishedEmail = async (
  to,
  { username, caption, publishedAt },
) => {
  try {
    const transporter = createEmailTransporter();
    const sender = getSenderAddress();
    const formattedDate = new Date(publishedAt).toLocaleString("en-IN", {
      timeZone: "Asia/Kolkata",
      dateStyle: "medium",
      timeStyle: "short",
    });
    const previewCaption = caption
      ? caption.slice(0, 120) + (caption.length > 120 ? "..." : "")
      : "No caption";

    await transporter.sendMail({
      from: `"InstAI" <${sender}>`,
      to,
      subject: "Your scheduled InstAI post is now live!",
      text: `Hi @${username},\n\nYour scheduled post has been published on ${formattedDate}.\n\nCaption: ${previewCaption}\n\nThank you for using InstAI!`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #fafafa; color: #262626;">
          <div style="background: #ffffff; border: 1px solid #dbdbdb; border-radius: 12px; padding: 24px;">
            <h2 style="margin: 0 0 12px; color: #111111;">Scheduled Post Published</h2>
            <p style="margin: 0 0 14px; font-size: 14px; line-height: 1.5;">
              Hi <strong>@${username}</strong>, your scheduled post is now live on InstAI!
            </p>
            <div style="background: #f5f5f5; border-radius: 8px; padding: 12px 14px; margin-bottom: 16px; font-size: 13px;">
              <div><strong>Published at:</strong> ${formattedDate}</div>
              <div style="margin-top: 6px;"><strong>Caption:</strong> ${previewCaption}</div>
            </div>
            <p style="margin: 0; font-size: 12px; color: #737373;">InstAI Automated Publishing</p>
          </div>
        </div>
      `,
    });
  } catch (error) {
    console.error("Scheduled post email error:", error.message);
    throw error;
  }
};
