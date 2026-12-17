import crypto from "crypto";
import mongoose from "mongoose";
import Subscription from "../models/SubscriptionModel.js";
import PaymentRecord from "../models/PaymentRecordModel.js";
import User from "../models/userModel.js";
import { getPlanConfig } from "../config/plans.js";
import { sendSubscriptionInvoiceEmail } from "./emailService.js";

export const generateInvoiceId = () => {
  const datePart = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  })
    .format(new Date())
    .replace(/-/g, "");
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `INV-${datePart}-${randomPart}`;
};

export const addOneMonth = (fromDate = new Date()) => {
  const next = new Date(fromDate);
  const originalDay = next.getDate();
  next.setMonth(next.getMonth() + 1);
  if (next.getDate() < originalDay) {
    next.setDate(0);
  }
  return next;
};

export const ensureUserSubscription = async (userId) => {
  let subscription = await Subscription.findOne({ userId });

  if (!subscription) {
    const freePlan = getPlanConfig("free");

    try {
      subscription = await Subscription.create({
        userId,
        plan: "free",
        status: "active",
        postsUsed: 0,
        lifetimeFreePostsUsed: 0,
        postLimit: freePlan.postLimit,
        planStartDate: new Date(),
        planValidUntil: null,
        nextRenewalDate: null,
        cancelAtPeriodEnd: false,
      });
    } catch (err) {
      if (err.code === 11000) {
        subscription = await Subscription.findOne({ userId });
      } else {
        throw err;
      }
    }
  }

  if (!subscription) {
    throw new Error("Unable to create or retrieve user subscription.");
  }

  // Always keep the User reference synchronized.
  await User.findByIdAndUpdate(userId, {
    $set: { subscription: subscription._id },
  });

  return subscription;
};

export const reconcileSubscriptionValidity = async (
  subscription,
  session = null,
) => {
  if (!subscription) return null;

  const now = new Date();
  let changed = false;

  const isPaid = subscription.plan !== "free";

  if (
    isPaid &&
    subscription.planValidUntil &&
    now >= new Date(subscription.planValidUntil)
  ) {
    const freePlan = getPlanConfig("free");

    subscription.plan = "free";
    subscription.status = "active";
    subscription.postsUsed = subscription.lifetimeFreePostsUsed ?? 0;
    subscription.postLimit = freePlan.postLimit;
    subscription.planStartDate = now;
    subscription.planValidUntil = null;
    subscription.nextRenewalDate = null;
    subscription.cancelAtPeriodEnd = false;
    subscription.razorpaySubscriptionId = null;

    changed = true;
  }

  const planConfig = getPlanConfig(subscription.plan) || getPlanConfig("free");

  const expectedPostLimit = planConfig.isUnlimited
    ? null
    : planConfig.postLimit;

  if (subscription.postLimit !== expectedPostLimit) {
    subscription.postLimit = expectedPostLimit;
    changed = true;
  }

  if (changed) {
    await subscription.save(session ? { session } : {});
  }

  return subscription;
};

export const serializeSubscription = (subscription) => {
  if (!subscription) return null;

  const planConfig = getPlanConfig(subscription.plan) || getPlanConfig("free");
  const isUnlimited = planConfig.id === "gold";

  const postLimit = isUnlimited
    ? null
    : (subscription.postLimit ?? planConfig.postLimit);
  const postsUsed =
    planConfig.id === "free"
      ? (subscription.lifetimeFreePostsUsed ?? 0)
      : (subscription.postsUsed ?? 0);
  const remainingPosts = isUnlimited
    ? null
    : Math.max(0, postLimit - postsUsed);

  return {
    _id: subscription._id,
    userId: subscription.userId,
    plan: planConfig.id,
    planName: planConfig.name,
    displayPrice: planConfig.displayPrice,
    status: subscription.status,
    postsUsed,
    lifetimeFreePostsUsed: subscription.lifetimeFreePostsUsed ?? 0,
    postLimit,
    isUnlimited,
    remainingPosts,
    planStartDate: subscription.planStartDate,
    planValidUntil: subscription.planValidUntil,
    nextRenewalDate: subscription.nextRenewalDate,
    cancelAtPeriodEnd: Boolean(subscription.cancelAtPeriodEnd),
    razorpaySubscriptionId: subscription.razorpaySubscriptionId || null,
    razorpayOrderId: subscription.razorpayOrderId || null,
    razorpayPaymentId: subscription.razorpayPaymentId || null,
    invoices: [...(subscription.invoices || [])].sort(
      (a, b) => new Date(b.issuedAt) - new Date(a.issuedAt),
    ),
  };
};

export const activateOrRenewPlan = async ({
  userId,
  planId,
  razorpayOrderId = null,
  razorpayPaymentId = null,
  razorpaySubscriptionId = null,
  razorpaySignature = null,
  eventSource = "checkout_verify",
}) => {
  const planConfig = getPlanConfig(planId);
  if (!planConfig || planConfig.id === "free") {
    throw new Error("Invalid paid subscription plan");
  }

  // Ensure the user has a Subscription document and synchronized User reference before starting the transaction
  await ensureUserSubscription(userId);

  const session = await mongoose.startSession();
  let resultSubscription = null;
  let resultInvoice = null;
  let alreadyProcessed = false;
  let shouldSendEmail = false;

  try {
    await session.withTransaction(async () => {
      const subscription = await Subscription.findOne({ userId }).session(
        session,
      );
      if (!subscription) {
        throw new Error("User subscription record not found.");
      }

      // Find the exact payment first.
      let existingRecord = null;

      if (razorpayPaymentId) {
        existingRecord = await PaymentRecord.findOne({
          userId,
          razorpayPaymentId,
        }).session(session);
      }

      // Otherwise, reuse only an initiated order record.

      if (!existingRecord && razorpayOrderId) {
        existingRecord = await PaymentRecord.findOne({
          userId,
          razorpayOrderId,
        })
          .sort({ createdAt: -1 })
          .session(session);
      }

      // For the first subscription payment, reuse only an initiated record.
      // Never match an older captured payment using subscription ID alone.
      if (!existingRecord && razorpaySubscriptionId) {
        existingRecord = await PaymentRecord.findOne({
          userId,
          razorpaySubscriptionId,
          status: "created",
        }).session(session);
      }

      // 2. Reject failed or refunded payments from ever activating a plan
      if (
        existingRecord &&
        (existingRecord.status === "failed" ||
          existingRecord.status === "refunded")
      ) {
        const err = new Error(
          `Cannot activate plan for a ${existingRecord.status} payment record.`,
        );
        err.code = "PAYMENT_NOT_ELIGIBLE";
        throw err;
      }

      if (
        existingRecord?.status === "captured" &&
        razorpayPaymentId &&
        existingRecord.razorpayPaymentId !== razorpayPaymentId
      ) {
        const err = new Error(
          "Payment ID does not match the captured order payment.",
        );
        err.code = "PAYMENT_ID_MISMATCH";
        throw err;
      }

      // 3. Atomic idempotency check (handles concurrent /verify + webhook calls safely)
      const alreadyCapturedOnRecord =
        existingRecord?.status === "captured" &&
        (!razorpayPaymentId ||
          existingRecord.razorpayPaymentId === razorpayPaymentId);

      const existingInvoice = subscription.invoices?.find(
        (inv) =>
          inv.status === "success" &&
          ((razorpayPaymentId && inv.transactionId === razorpayPaymentId) ||
            (razorpayOrderId && inv.orderId === razorpayOrderId) ||
            (existingRecord?.invoiceId &&
              inv.invoiceId === existingRecord.invoiceId)),
      );

      if (alreadyCapturedOnRecord || existingInvoice) {
        resultSubscription = subscription;
        resultInvoice = existingInvoice || null;
        alreadyProcessed = true;
        return;
      }

      const now = new Date();
      const validUntil = addOneMonth(now);
      const nextRenewal = addOneMonth(now);
      const invoiceId = existingRecord?.invoiceId || generateInvoiceId();

      const resolvedPlanConfig = existingRecord?.plan
        ? getPlanConfig(existingRecord.plan) || planConfig
        : planConfig;

      const invoiceEntry = {
        invoiceId,
        transactionId: razorpayPaymentId || razorpayOrderId || invoiceId,
        orderId: razorpayOrderId || existingRecord?.razorpayOrderId || null,
        subscriptionId:
          razorpaySubscriptionId ||
          existingRecord?.razorpaySubscriptionId ||
          null,
        plan: resolvedPlanConfig.id,
        planName: resolvedPlanConfig.name,
        amountInPaise: resolvedPlanConfig.priceInPaise,
        amountPaid: resolvedPlanConfig.priceInInr,
        currency: "INR",
        status: "success",
        failureReason: null,
        planStartDate: now,
        planValidUntil: validUntil,
        nextRenewalDate: nextRenewal,
        issuedAt: now,
      };

      // 4. Update PaymentRecord first inside the transaction
      if (existingRecord) {
        existingRecord.subscriptionId = subscription._id;
        existingRecord.plan = resolvedPlanConfig.id;
        existingRecord.amountInPaise = resolvedPlanConfig.priceInPaise;
        existingRecord.amountPaid = resolvedPlanConfig.priceInInr;
        existingRecord.razorpayPaymentId =
          razorpayPaymentId || existingRecord.razorpayPaymentId;
        existingRecord.razorpaySubscriptionId =
          razorpaySubscriptionId || existingRecord.razorpaySubscriptionId;
        existingRecord.razorpaySignature =
          razorpaySignature || existingRecord.razorpaySignature;
        existingRecord.invoiceId = invoiceId;

        existingRecord.status = "captured";
        existingRecord.eventSource = eventSource;
        existingRecord.failureReason = null;
        existingRecord.paidAt = now;

        // Update or add the successful payment attempt.
        if (razorpayPaymentId) {
          const successfulAttempt = existingRecord.paymentAttempts.find(
            (attempt) => attempt.razorpayPaymentId === razorpayPaymentId,
          );

          if (successfulAttempt) {
            successfulAttempt.status = "captured";
            successfulAttempt.failureReason = null;
            successfulAttempt.eventSource = eventSource;
            successfulAttempt.attemptedAt = now;
          } else {
            existingRecord.paymentAttempts.push({
              razorpayPaymentId,
              status: "captured",
              failureReason: null,
              eventSource,
              attemptedAt: now,
            });
          }
        }

        await existingRecord.save({ session });
      } else {
        await PaymentRecord.create(
          [
            {
              userId,
              subscriptionId: subscription._id,
              plan: resolvedPlanConfig.id,
              amountInPaise: resolvedPlanConfig.priceInPaise,
              amountPaid: resolvedPlanConfig.priceInInr,
              currency: "INR",
              razorpayOrderId,
              razorpayPaymentId,
              razorpaySubscriptionId,
              razorpaySignature,
              invoiceId,
              status: "captured",
              eventSource,
              paidAt: now,
              paymentAttempts: razorpayPaymentId
                ? [
                    {
                      razorpayPaymentId,
                      status: "captured",
                      failureReason: null,
                      eventSource,
                      attemptedAt: now,
                    },
                  ]
                : [],
            },
          ],
          { session },
        );
      }

      // 5. Activate/renew Subscription and append invoice atomically
      subscription.plan = resolvedPlanConfig.id;
      subscription.status = "active";
      subscription.postsUsed = 0;
      subscription.postLimit = resolvedPlanConfig.isUnlimited
        ? null
        : resolvedPlanConfig.postLimit;
      subscription.planStartDate = now;
      subscription.planValidUntil = validUntil;
      subscription.nextRenewalDate = nextRenewal;
      subscription.cancelAtPeriodEnd = false;

      if (razorpayOrderId) subscription.razorpayOrderId = razorpayOrderId;
      if (razorpayPaymentId) subscription.razorpayPaymentId = razorpayPaymentId;
      if (razorpaySubscriptionId) {
        subscription.razorpaySubscriptionId = razorpaySubscriptionId;
      }

      subscription.invoices.push(invoiceEntry);
      await subscription.save({ session });

      await User.findByIdAndUpdate(
        userId,
        { $set: { subscription: subscription._id } },
        { session },
      );

      resultSubscription = subscription;
      resultInvoice = invoiceEntry;
      shouldSendEmail = true;
    });
  } finally {
    await session.endSession();
  }

  // 6. Send automated HTML invoice email non-blockingly after transaction commits
  if (shouldSendEmail && resultInvoice) {
    User.findById(userId)
      .select("email fullName")
      .lean()
      .then((user) => {
        if (!user?.email) return;
        return sendSubscriptionInvoiceEmail(user.email, {
          fullName: user.fullName || "Creator",
          invoiceId: resultInvoice.invoiceId,
          transactionId: resultInvoice.transactionId,
          planName: resultInvoice.planName,
          amountPaidInr: resultInvoice.amountPaid,
          planStartDate: resultInvoice.planStartDate,
          planValidUntil: resultInvoice.planValidUntil,
          nextRenewalDate: resultInvoice.nextRenewalDate,
        });
      })
      .catch((emailErr) => {
        console.error(
          "Invoice email failed (payment still activated):",
          emailErr.message,
        );
      });
  }

  return {
    subscription: resultSubscription,
    invoice: resultInvoice,
    alreadyProcessed,
  };
};

export const recordFailedPayment = async ({
  userId,
  planId = null,
  razorpayOrderId = null,
  razorpayPaymentId = null,
  razorpaySubscriptionId = null,
  failureReason = "Payment failed or cancelled",
  eventSource = "webhook",
}) => {
  await ensureUserSubscription(userId);

  const session = await mongoose.startSession();
  let resultSubscription = null;
  let alreadyLogged = false;

  try {
    await session.withTransaction(async () => {
      const subscription = await Subscription.findOne({ userId }).session(
        session,
      );

      if (!subscription) {
        throw new Error("User subscription record not found.");
      }

      let existingRecord = null;

      // Find the checkout using the individual payment ID first.
      if (razorpayPaymentId) {
        existingRecord = await PaymentRecord.findOne({
          userId,
          razorpayPaymentId,
        }).session(session);
      }

      // If not found, locate the checkout/order.
      if (!existingRecord && razorpayOrderId) {
        existingRecord = await PaymentRecord.findOne({
          userId,
          razorpayOrderId,
        }).session(session);
      }

      // Locate an initiated subscription checkout.
      if (!existingRecord && razorpaySubscriptionId) {
        existingRecord = await PaymentRecord.findOne({
          userId,
          razorpaySubscriptionId,
          status: "created",
        }).session(session);
      }

      // Client-reported failures must have a server-created record.
      if (!existingRecord && eventSource !== "webhook") {
        const err = new Error("No matching server payment record found.");
        err.code = "PAYMENT_RECORD_NOT_FOUND";
        throw err;
      }

      // Never modify a successful or refunded checkout.
      if (
        existingRecord &&
        (existingRecord.status === "captured" ||
          existingRecord.status === "refunded")
      ) {
        resultSubscription = subscription;
        alreadyLogged = true;
        return;
      }

      // A genuinely failed checkout from older data cannot be reused.
      if (existingRecord?.status === "failed") {
        resultSubscription = subscription;
        alreadyLogged = true;
        return;
      }

      const resolvedPlanId = existingRecord?.plan || planId;
      const planConfig = getPlanConfig(resolvedPlanId);

      if (!planConfig || planConfig.id === "free") {
        const err = new Error("Invalid paid subscription plan.");
        err.code = "INVALID_PLAN";
        throw err;
      }

      const now = new Date();

      if (existingRecord) {
        // Keep the main checkout record retryable.
        existingRecord.subscriptionId = subscription._id;
        existingRecord.status = "created";
        existingRecord.eventSource = eventSource;

        // Record this individual failed attempt.
        if (razorpayPaymentId) {
          const previousAttempt = existingRecord.paymentAttempts.find(
            (attempt) => attempt.razorpayPaymentId === razorpayPaymentId,
          );

          if (previousAttempt) {
            if (previousAttempt.status === "captured") {
              resultSubscription = subscription;
              alreadyLogged = true;
              return;
            }

            previousAttempt.status = "failed";
            previousAttempt.failureReason = failureReason;
            previousAttempt.eventSource = eventSource;
            previousAttempt.attemptedAt = now;
          } else {
            existingRecord.paymentAttempts.push({
              razorpayPaymentId,
              status: "failed",
              failureReason,
              eventSource,
              attemptedAt: now,
            });
          }
        }else {
          const twoMinutesAgo = new Date(now.getTime() - 2 * 60 * 1000);
          const alreadyRecordedSimilarFailure =
            existingRecord.paymentAttempts.some(
              (attempt) =>
                !attempt.razorpayPaymentId &&
                attempt.status === "failed" &&
                attempt.failureReason === failureReason &&
                attempt.attemptedAt &&
                new Date(attempt.attemptedAt) >= twoMinutesAgo,
            );

          if (alreadyRecordedSimilarFailure) {
            resultSubscription = subscription;
            alreadyLogged = true;
            return;
          }

          existingRecord.paymentAttempts.push({
            status: "failed",
            failureReason,
            eventSource,
            attemptedAt: now,
          });
        }        

        await existingRecord.save({ session });
      } else {
        // Preserve a verified webhook failure if no checkout record exists.
        await PaymentRecord.create(
          [
            {
              userId,
              subscriptionId: subscription._id,
              plan: planConfig.id,
              amountInPaise: planConfig.priceInPaise,
              amountPaid: planConfig.priceInInr,
              currency: "INR",
              razorpayOrderId,
              razorpaySubscriptionId,
              invoiceId: generateInvoiceId(),
              status: "created",
              eventSource,
              paymentAttempts: [
                {
                  razorpayPaymentId,
                  status: "failed",
                  failureReason,
                  eventSource,
                  attemptedAt: now,
                },
              ],
            },
          ],
          { session },
        );
      }

      // Do not create a failed invoice.
      // An invoice is generated when payment succeeds.
      resultSubscription = subscription;
    });
  } finally {
    await session.endSession();
  }

  return { subscription: resultSubscription, alreadyLogged };
};
