import mongoose from "mongoose";

const invoiceSchema = new mongoose.Schema(
  {
    invoiceId: { type: String, required: true },
    transactionId: { type: String, default: null },
    orderId: { type: String, default: null },
    subscriptionId: { type: String, default: null },
    plan: {
      type: String,
      enum: ["free", "bronze", "silver", "gold"],
      required: true,
    },
    planName: { type: String, required: true },
    amountInPaise: { type: Number, required: true },
    amountPaid: { type: Number, required: true },
    currency: { type: String, default: "INR" },
    status: {
      type: String,
      enum: ["success", "failed"],
      required: true,
    },
    failureReason: { type: String, default: null },
    planStartDate: { type: Date, default: null },
    planValidUntil: { type: Date, default: null },
    nextRenewalDate: { type: Date, default: null },
    issuedAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    plan: {
      type: String,
      enum: ["free", "bronze", "silver", "gold"],
      default: "free",
    },
    status: {
      type: String,
      enum: ["active", "cancelled", "expired", "failed"],
      default: "active",
    },
    postsUsed: {
      type: Number,
      default: 0,
      min: 0,
    },
    lifetimeFreePostsUsed: {
      type: Number,
      default: 0,
      min: 0,
    },
    postLimit: {
      type: Number,
      default: null, // null represents unlimited (Gold Plan)
    },
    razorpaySubscriptionId: {
      type: String,
      default: null,
      index: true,
    },
    razorpayOrderId: {
      type: String,
      default: null,
    },
    razorpayPaymentId: {
      type: String,
      default: null,
    },
    planStartDate: {
      type: Date,
      default: Date.now,
    },
    planValidUntil: {
      type: Date,
      default: null,
    },
    nextRenewalDate: {
      type: Date,
      default: null,
    },
    cancelAtPeriodEnd: {
      type: Boolean,
      default: false,
    },
    invoices: {
      type: [invoiceSchema],
      default: [],
    },
  },
  { timestamps: true },
);

export default mongoose.model("Subscription", subscriptionSchema);
