import { create } from "zustand";
import axiosInstance from "@/lib/axios";

export type PlanId = "free" | "bronze" | "silver" | "gold";

export interface PlanItem {
  id: PlanId;
  name: string;
  priceInPaise: number;
  priceInInr: number;
  displayPrice: string;
  postLimit: number | null;
  isUnlimited: boolean;
  description: string;
  features: string[];
  supportsAutoRenewal: boolean;
}

export interface InvoiceRecord {
  _id?: string;
  invoiceId: string;
  transactionId?: string | null;
  orderId?: string | null;
  subscriptionId?: string | null;
  plan: PlanId;
  planName: string;
  amountInPaise: number;
  amountPaid: number;
  currency: string;
  status: "success" | "failed";
  failureReason?: string | null;
  planStartDate?: string | null;
  planValidUntil?: string | null;
  nextRenewalDate?: string | null;
  issuedAt: string;
}

export interface PaymentRecordItem {
  _id: string;
  plan: PlanId;
  amountInPaise: number;
  amountPaid: number;
  currency: string;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  razorpaySubscriptionId?: string | null;
  invoiceId?: string | null;
  status: "created" | "captured" | "failed" | "refunded";
  eventSource: string;
  failureReason?: string | null;
  paidAt?: string | null;
  createdAt: string;
}

export interface ISTWindowStatus {
  windowOpen: boolean;
  hour: number;
  minute: number;
  second: number;
  istTime: string;
  allowedWindow: string;
}

export interface SubscriptionData {
  _id: string;
  userId: string;
  plan: PlanId;
  planName: string;
  displayPrice: string;
  status: "active" | "cancelled" | "expired" | "failed";
  postsUsed: number;
  lifetimeFreePostsUsed?: number;
  postLimit: number | null;
  isUnlimited: boolean;
  remainingPosts: number | null;
  planStartDate: string | null;
  planValidUntil: string | null;
  nextRenewalDate: string | null;
  cancelAtPeriodEnd: boolean;
  razorpaySubscriptionId: string | null;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  invoices: InvoiceRecord[];
}

interface SubscriptionState {
  subscription: SubscriptionData | null;
  plans: PlanItem[];
  paymentRecords: PaymentRecordItem[];
  istWindow: ISTWindowStatus | null;
  loading: boolean;
  initialized: boolean;
  fetchSubscription: () => Promise<void>;
  setSubscription: (sub: SubscriptionData | null) => void;
  reset: () => void;
  error: string | null;
}

const useSubscriptionStore = create<SubscriptionState>((set) => ({
  subscription: null,
  plans: [],
  paymentRecords: [],
  istWindow: null,
  loading: false,
  initialized: false,
  error: null,

  fetchSubscription: async () => {
    try {
      set({ loading: true, error: null });

      const res = await axiosInstance.get("/subscription/me");

      if (!res.data?.success) {
        throw new Error(
          res.data?.message || "Failed to fetch subscription details.",
        );
      }

      set({
        subscription: res.data.subscription || null,
        plans: res.data.plans || [],
        paymentRecords: res.data.paymentRecords || [],
        istWindow: res.data.istWindow || null,
        initialized: true,
        error: null,
      });
    } catch (error: any) {
      console.error("Fetch subscription error:", error);

      set({
        error:
          error.response?.data?.message ||
          error.message ||
          "Unable to load subscription details.",
      });
    } finally {
      set({ loading: false });
    }
  },

  setSubscription: (sub) => {
    set({
      subscription: sub,
      initialized: true,
    });
  },

  reset: () => {
    set({
      subscription: null,
      plans: [],
      paymentRecords: [],
      istWindow: null,
      loading: false,
      initialized: false,
      error: null,
    });
  },
}));

export default useSubscriptionStore;
