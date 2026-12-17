import crypto from "crypto";
import PaymentRecord from "../models/PaymentRecordModel.js";
import Subscription from "../models/SubscriptionModel.js";
import User from "../models/userModel.js";
import {
  getPlanConfig,
  listPublicPlans,
  PAID_PLAN_IDS,
} from "../config/plans.js";
import { getRazorpayClient, getRazorpayPublicKey } from "../config/razorpay.js";
import { getISTWindowStatus } from "../middleware/paymentWindow.js";
import {
  activateOrRenewPlan,
  ensureUserSubscription,
  generateInvoiceId,
  reconcileSubscriptionValidity,
  recordFailedPayment,
  serializeSubscription,
} from "../services/subscriptionService.js";

const timingSafeCompareHex = (a, b) => {
  if (
    typeof a !== "string" ||
    typeof b !== "string" ||
    !/^[0-9a-f]{64}$/i.test(a) ||
    !/^[0-9a-f]{64}$/i.test(b)
  ) {
    return false;
  }

  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");

  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

export const getPlans = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      plans: listPublicPlans(),
      istWindow: getISTWindowStatus(),
    });
  } catch (error) {
    console.error("Get plans error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to load subscription plans.",
    });
  }
};

export const getMySubscription = async (req, res) => {
  try {
    let subscription = await ensureUserSubscription(req.user._id);
    subscription = await reconcileSubscriptionValidity(subscription);

    const paymentRecords = await PaymentRecord.find({ userId: req.user._id })
      .select(
        "plan amountInPaise amountPaid currency razorpayOrderId razorpayPaymentId razorpaySubscriptionId invoiceId status eventSource failureReason paidAt createdAt",
      )
      .sort({ createdAt: -1 })
      .limit(25)
      .lean();

    return res.status(200).json({
      success: true,
      subscription: serializeSubscription(subscription),
      plans: listPublicPlans(),
      paymentRecords,
      istWindow: getISTWindowStatus(),
    });
  } catch (error) {
    console.error("Get my subscription error:", error);
    return res.status(500).json({
      success: false,
      message: "Unable to fetch subscription details.",
    });
  }
};

export const createCheckout = async (req, res) => {
  try {
    const { planId } = req.body;
    const planConfig = getPlanConfig(planId);

    if (!planConfig || !PAID_PLAN_IDS.includes(planConfig.id)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid paid plan (bronze, silver, or gold).",
      });
    }

    let subscription = await ensureUserSubscription(req.user._id);
    subscription = await reconcileSubscriptionValidity(subscription);

    if (
      subscription.plan === planConfig.id &&
      subscription.status === "active" &&
      !subscription.cancelAtPeriodEnd &&
      subscription.planValidUntil &&
      new Date(subscription.planValidUntil) > new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: `You are already subscribed to the ${planConfig.name}.`,
      });
    }

    const razorpay = getRazorpayClient();
    const keyId = getRazorpayPublicKey();
    const invoiceId = generateInvoiceId();

    const notes = {
      userId: String(req.user._id),
      planId: planConfig.id,
      email: req.user.email,
      invoiceId,
    };

    // Use Razorpay Subscriptions API if a Razorpay Plan ID is configured; otherwise use Razorpay Orders API
    if (planConfig.razorpayPlanId) {
      const rzpSubscription = await razorpay.subscriptions.create({
        plan_id: planConfig.razorpayPlanId,
        total_count: 12,
        quantity: 1,
        customer_notify: 1,
        notes,
      });

      await PaymentRecord.create({
        userId: req.user._id,
        subscriptionId: subscription._id,
        plan: planConfig.id,
        amountInPaise: planConfig.priceInPaise,
        amountPaid: planConfig.priceInInr,
        currency: "INR",
        razorpaySubscriptionId: rzpSubscription.id,
        invoiceId,
        status: "created",
        eventSource: "order_init",
      });

      return res.status(200).json({
        success: true,
        mode: "subscription",
        keyId,
        subscriptionId: rzpSubscription.id,
        orderId: null,
        amountInPaise: planConfig.priceInPaise,
        amountInInr: planConfig.priceInInr,
        currency: "INR",
        plan: {
          id: planConfig.id,
          name: planConfig.name,
          postLimit: planConfig.postLimit,
        },
        prefill: {
          name: req.user.fullName,
          email: req.user.email,
          contact: req.user.phoneNumber || "",
        },
      });
    }

    const order = await razorpay.orders.create({
      amount: planConfig.priceInPaise,
      currency: "INR",
      receipt: invoiceId,
      notes,
    });

    await PaymentRecord.create({
      userId: req.user._id,
      subscriptionId: subscription._id,
      plan: planConfig.id,
      amountInPaise: planConfig.priceInPaise,
      amountPaid: planConfig.priceInInr,
      currency: "INR",
      razorpayOrderId: order.id,
      invoiceId,
      status: "created",
      eventSource: "order_init",
    });

    return res.status(200).json({
      success: true,
      mode: "order",
      keyId,
      orderId: order.id,
      subscriptionId: null,
      amountInPaise: order.amount,
      amountInInr: planConfig.priceInInr,
      currency: order.currency,
      plan: {
        id: planConfig.id,
        name: planConfig.name,
        postLimit: planConfig.postLimit,
      },
      prefill: {
        name: req.user.fullName,
        email: req.user.email,
        contact: req.user.phoneNumber || "",
      },
    });
  } catch (error) {
    console.error("Create Razorpay checkout error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to initiate Razorpay payment.",
    });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_subscription_id,
      razorpay_signature,
    } = req.body;

    if (!razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({
        success: false,
        message: "Missing Razorpay payment verification fields.",
      });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keySecret) {
      return res.status(500).json({
        success: false,
        message: "Razorpay secret key is not configured on the server.",
      });
    }

    let payloadToSign = "";
    if (razorpay_order_id) {
      payloadToSign = `${razorpay_order_id}|${razorpay_payment_id}`;
    } else if (razorpay_subscription_id) {
      payloadToSign = `${razorpay_payment_id}|${razorpay_subscription_id}`;
    } else {
      return res.status(400).json({
        success: false,
        message:
          "Either razorpay_order_id or razorpay_subscription_id is required.",
      });
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(payloadToSign)
      .digest("hex");

    if (!timingSafeCompareHex(expectedSignature, razorpay_signature)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_SIGNATURE",
        message: "Payment signature verification failed.",
      });
    }

    // Strictly resolve plan from the server-initiated PaymentRecord (never trust client planId)
    const initiatedRecord = await PaymentRecord.findOne({
      userId: req.user._id,
      ...(razorpay_order_id
        ? { razorpayOrderId: razorpay_order_id }
        : { razorpaySubscriptionId: razorpay_subscription_id }),
    })
      .sort({ createdAt: -1 })
      .lean();

    if (!initiatedRecord) {
      return res.status(404).json({
        success: false,
        code: "PAYMENT_RECORD_NOT_FOUND",
        message: "No matching initiated payment record found for this order.",
      });
    }

    if (
      initiatedRecord.status === "failed" ||
      initiatedRecord.status === "refunded"
    ) {
      return res.status(400).json({
        success: false,
        code: "PAYMENT_NOT_ELIGIBLE",
        message: "This payment cannot be activated.",
      });
    }

    if (
      initiatedRecord.status === "captured" &&
      initiatedRecord.razorpayPaymentId &&
      initiatedRecord.razorpayPaymentId !== razorpay_payment_id
    ) {
      return res.status(409).json({
        success: false,
        code: "PAYMENT_ID_MISMATCH",
        message: "A different payment ID was already captured for this order.",
      });
    }

    const planConfig = getPlanConfig(initiatedRecord.plan);
    if (!planConfig || !PAID_PLAN_IDS.includes(planConfig.id)) {
      return res.status(400).json({
        success: false,
        message: "Unable to resolve valid subscription plan for payment.",
      });
    }

    const razorpay = getRazorpayClient();
    const payment = await razorpay.payments.fetch(razorpay_payment_id);

    if (
      payment.status !== "captured" ||
      payment.amount !== initiatedRecord.amountInPaise ||
      payment.currency !== initiatedRecord.currency
    ) {
      return res.status(400).json({
        success: false,
        code: "PAYMENT_DETAILS_MISMATCH",
        message: "Payment details could not be verified.",
      });
    }

    const paymentMatchesInitiatedRecord = razorpay_order_id
      ? payment.order_id === initiatedRecord.razorpayOrderId
      : payment.subscription_id === initiatedRecord.razorpaySubscriptionId;

    if (!paymentMatchesInitiatedRecord) {
      return res.status(400).json({
        success: false,
        code: "PAYMENT_ASSOCIATION_MISMATCH",
        message: "Payment does not belong to the initiated checkout.",
      });
    }

    const { subscription, invoice, alreadyProcessed } =
      await activateOrRenewPlan({
        userId: req.user._id,
        planId: planConfig.id,
        razorpayOrderId: razorpay_order_id || null,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySubscriptionId: razorpay_subscription_id || null,
        razorpaySignature: razorpay_signature,
        eventSource: "checkout_verify",
      });

    return res.status(200).json({
      success: true,
      message: alreadyProcessed
        ? "Payment already verified."
        : `${planConfig.name} activated successfully! Invoice sent to your email.`,
      subscription: serializeSubscription(subscription),
      invoice,
    });
  } catch (error) {
    console.error("Verify payment error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Payment verification failed.",
    });
  }
};

export const logPaymentFailure = async (req, res) => {
  try {
    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_subscription_id,
      reason,
    } = req.body;

    const existingRecord =
      razorpay_order_id || razorpay_subscription_id
        ? await PaymentRecord.findOne({
            userId: req.user._id,
            ...(razorpay_order_id
              ? { razorpayOrderId: razorpay_order_id }
              : { razorpaySubscriptionId: razorpay_subscription_id }),
          })
            .sort({ createdAt: -1 })
            .lean()
        : null;

    if (!existingRecord) {
      return res.status(404).json({
        success: false,
        message: "No matching initiated payment record found.",
      });
    }

    if (
      existingRecord.status === "captured" ||
      existingRecord.status === "refunded"
    ) {
      return res.status(409).json({
        success: false,
        message: "This payment has already been processed.",
      });
    }

    // Non-authoritative client telemetry: keep PaymentRecord in "created" state
    // until Razorpay confirms the final outcome via a verified webhook.
    console.warn("Client checkout failure telemetry:", {
      userId: String(req.user._id),
      invoiceId: existingRecord.invoiceId,
      razorpayOrderId: razorpay_order_id || null,
      razorpayPaymentId: razorpay_payment_id || null,
      razorpaySubscriptionId: razorpay_subscription_id || null,
      reason: reason || "Client checkout dismissed or failed",
    });

    const currentSub = await ensureUserSubscription(req.user._id);

    return res.status(200).json({
      success: true,
      message: "Checkout failure event noted.",
      subscription: serializeSubscription(currentSub),
    });
  } catch (error) {
    console.error("Log payment failure error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to log payment failure.",
    });
  }
};

export const cancelSubscription = async (req, res) => {
  try {
    const { immediate = false } = req.body || {};
    let subscription = await ensureUserSubscription(req.user._id);
    subscription = await reconcileSubscriptionValidity(subscription);

    if (subscription.plan === "free") {
      return res.status(400).json({
        success: false,
        message: "You are currently on the Free Plan.",
      });
    }

    if (subscription.razorpaySubscriptionId) {
      try {
        const razorpay = getRazorpayClient();
        await razorpay.subscriptions.cancel(
          subscription.razorpaySubscriptionId,
          Boolean(!immediate),
        );
      } catch (rzpErr) {
        const desc = rzpErr?.error?.description || rzpErr?.message || "";
        // Ignore if Razorpay already marked the subscription cancelled/completed
        if (!/already cancelled|not active|completed/i.test(desc)) {
          console.error("Razorpay remote subscription cancel failed:", desc);
          return res.status(502).json({
            success: false,
            code: "RAZORPAY_CANCEL_FAILED",
            message:
              "Unable to cancel subscription with Razorpay right now. Please try again shortly.",
          });
        }
      }
    }

    if (immediate) {
      const freePlan = getPlanConfig("free");
      subscription.plan = "free";
      subscription.status = "active";
      subscription.postLimit = freePlan.postLimit;
      subscription.postsUsed = subscription.lifetimeFreePostsUsed ?? 0;
      subscription.planStartDate = new Date();
      subscription.planValidUntil = null;
      subscription.nextRenewalDate = null;
      subscription.cancelAtPeriodEnd = false;
      subscription.razorpaySubscriptionId = null;
    } else {
      subscription.status = "cancelled";
      subscription.cancelAtPeriodEnd = true;
      subscription.nextRenewalDate = null;
    }

    await subscription.save();

    await User.findByIdAndUpdate(req.user._id, {
      $set: { subscription: subscription._id },
    });

    return res.status(200).json({
      success: true,
      message: immediate
        ? "Subscription cancelled immediately. Your account is now on the Free Plan."
        : "Subscription cancelled. You will retain your current plan benefits until the end of your billing period, then revert to the Free Plan.",
      subscription: serializeSubscription(subscription),
    });
  } catch (error) {
    console.error("Cancel subscription error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Unable to cancel subscription.",
    });
  }
};

export const handleRazorpayWebhook = async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers["x-razorpay-signature"];

    if (!webhookSecret) {
      return res.status(500).json({
        success: false,
        message: "Webhook secret is not configured.",
      });
    }

    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(JSON.stringify(req.body || {}), "utf8");

    const expectedSignature = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    if (!timingSafeCompareHex(expectedSignature, signature)) {
      return res.status(400).json({
        success: false,
        message: "Invalid webhook signature.",
      });
    }

    const event = JSON.parse(rawBody.toString("utf8"));
    const eventType = event.event;
    const paymentEntity = event.payload?.payment?.entity;
    const subscriptionEntity = event.payload?.subscription?.entity;

    if (eventType === "payment.captured" && paymentEntity) {
      const orderId = paymentEntity.order_id || null;
      const paymentId = paymentEntity.id;
      const rzpSubId = paymentEntity.subscription_id || null;

      let record = null;
      if (orderId) {
        record = await PaymentRecord.findOne({ razorpayOrderId: orderId })
          .sort({ createdAt: -1 })
          .lean();
      }
      if (!record && rzpSubId) {
        record = await PaymentRecord.findOne({
          razorpaySubscriptionId: rzpSubId,
        })
          .sort({ createdAt: -1 })
          .lean();
      }
      if (!record && paymentId) {
        record = await PaymentRecord.findOne({ razorpayPaymentId: paymentId })
          .sort({ createdAt: -1 })
          .lean();
      }

      if (
        record &&
        PAID_PLAN_IDS.includes(String(record.plan).toLowerCase()) &&
        Number(paymentEntity.amount) === Number(record.amountInPaise) &&
        String(paymentEntity.currency || "").toUpperCase() ===
          String(record.currency || "INR").toUpperCase()
      ) {
        await activateOrRenewPlan({
          userId: record.userId,
          planId: record.plan,
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySubscriptionId: rzpSubId,
          eventSource: "webhook",
        });
      }
    } else if (eventType === "payment.failed" && paymentEntity) {
      const orderId = paymentEntity.order_id || null;
      const paymentId = paymentEntity.id;
      const rzpSubId = paymentEntity.subscription_id || null;

      const failureReason =
        paymentEntity.error_description ||
        paymentEntity.error_reason ||
        "Payment failed";

      let targetUserId = null;
      let targetPlanId = null;

      // First, resolve recurring subscription payments.
      if (rzpSubId) {
        const existingSub = await Subscription.findOne({
          razorpaySubscriptionId: rzpSubId,
        }).lean();

        if (existingSub) {
          targetUserId = existingSub.userId;
          targetPlanId = existingSub.plan;
        }
      }

      // If no subscription was found, resolve using a server-created payment record.

      // If the Subscription document is not found, resolve using PaymentRecord.
      if (!targetUserId) {
        let record = null;

        if (rzpSubId) {
          record = await PaymentRecord.findOne({
            razorpaySubscriptionId: rzpSubId,
          })
            .sort({ createdAt: -1 })
            .lean();
        }

        if (!record && orderId) {
          record = await PaymentRecord.findOne({
            razorpayOrderId: orderId,
          })
            .sort({ createdAt: -1 })
            .lean();
        }

        if (!record && paymentId) {
          record = await PaymentRecord.findOne({
            razorpayPaymentId: paymentId,
          })
            .sort({ createdAt: -1 })
            .lean();
        }

        if (
          record &&
          record.status !== "captured" &&
          record.status !== "refunded"
        ) {
          targetUserId = record.userId;
          targetPlanId = record.plan;
        }
      }

      // Record the failure only for a valid paid plan.
      if (
        targetUserId &&
        targetPlanId &&
        PAID_PLAN_IDS.includes(String(targetPlanId).toLowerCase())
      ) {
        await recordFailedPayment({
          userId: targetUserId,
          planId: targetPlanId,
          razorpayOrderId: orderId,
          razorpayPaymentId: paymentId,
          razorpaySubscriptionId: rzpSubId,
          failureReason,
          eventSource: "webhook",
        });
      }
    } else if (eventType === "subscription.charged" && subscriptionEntity) {
      const rzpSubId = subscriptionEntity.id;
      const paymentId = paymentEntity?.id || null;

      // Resolve exclusively from exact Subscription or PaymentRecord matching razorpaySubscriptionId
      const existingSub = await Subscription.findOne({
        razorpaySubscriptionId: rzpSubId,
      });

      const existingRecord = await PaymentRecord.findOne({
        razorpaySubscriptionId: rzpSubId,
      })
        .sort({ createdAt: -1 })
        .lean();

      const targetUserId = existingSub?.userId || existingRecord?.userId;
      const targetPlanId = existingRecord?.plan || existingSub?.plan;

      if (
        targetUserId &&
        targetPlanId &&
        PAID_PLAN_IDS.includes(String(targetPlanId).toLowerCase())
      ) {
        await activateOrRenewPlan({
          userId: targetUserId,
          planId: targetPlanId,
          razorpayPaymentId: paymentId,
          razorpaySubscriptionId: rzpSubId,
          eventSource: "webhook",
        });
      }
    } else if (eventType === "subscription.cancelled" && subscriptionEntity) {
      const rzpSubId = subscriptionEntity.id;
      const existingSub = await Subscription.findOne({
        razorpaySubscriptionId: rzpSubId,
      });

      if (existingSub) {
        const now = new Date();
        if (
          existingSub.planValidUntil &&
          new Date(existingSub.planValidUntil) > now
        ) {
          existingSub.status = "cancelled";
          existingSub.cancelAtPeriodEnd = true;
          existingSub.nextRenewalDate = null;
          await existingSub.save();
        } else {
          const freePlan = getPlanConfig("free");
          existingSub.plan = "free";
          existingSub.status = "active";
          existingSub.postLimit = freePlan.postLimit;
          existingSub.postsUsed = existingSub.lifetimeFreePostsUsed ?? 0;
          existingSub.planValidUntil = null;
          existingSub.nextRenewalDate = null;
          existingSub.cancelAtPeriodEnd = false;
          existingSub.razorpaySubscriptionId = null;
          await existingSub.save();
        }

        await User.findByIdAndUpdate(existingSub.userId, {
          $set: { subscription: existingSub._id },
        });
      }
    }

    return res.status(200).json({ success: true, received: true });
  } catch (error) {
    console.error("Razorpay webhook processing error:", error);
    return res.status(500).json({
      success: false,
      message: "Webhook processing failed.",
    });
  }
};
