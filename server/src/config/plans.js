export const PLANS = {
  free: {
    id: "free",
    name: "Free Plan",
    priceInPaise: 0,
    priceInInr: 0,
    displayPrice: "₹0/month",
    postLimit: 1,
    isUnlimited: false,
    description: "Get started with essential sharing features.",
    features: [
      "1 lifetime free post",
      "Standard feed & story access",
      "AI caption enhancement",
    ],
    get razorpayPlanId() {
      return null;
    },
  },
  bronze: {
    id: "bronze",
    name: "Bronze Plan",
    priceInPaise: 10000,
    priceInInr: 100,
    displayPrice: "₹100/month",
    postLimit: 3,
    isUnlimited: false,
    description: "Great for casual creators sharing weekly moments.",
    features: [
      "Up to 3 posts per month",
      "Priority media publishing",
      "Monthly invoice & payment history",
    ],
    get razorpayPlanId() {
      return process.env.RAZORPAY_BRONZE_PLAN_ID || null;
    },
  },
  silver: {
    id: "silver",
    name: "Silver Plan",
    priceInPaise: 30000,
    priceInInr: 300,
    displayPrice: "₹300/month",
    postLimit: 5,
    isUnlimited: false,
    description: "Ideal for active storytellers growing their audience.",
    features: [
      "Up to 5 posts per month",
      "Priority support & AI tools",
      "Detailed GST/billing receipts",
    ],
    get razorpayPlanId() {
      return process.env.RAZORPAY_SILVER_PLAN_ID || null;
    },
  },
  gold: {
    id: "gold",
    name: "Gold Plan",
    priceInPaise: 100000,
    priceInInr: 1000,
    displayPrice: "₹1000/month",
    postLimit: null,
    isUnlimited: true,
    description: "Unrestricted publishing for power creators and brands.",
    features: [
      "Unlimited posts every month",
      "Full AI Studio & Stories access",
      "Priority billing & instant renewal",
    ],
    get razorpayPlanId() {
      return process.env.RAZORPAY_GOLD_PLAN_ID || null;
    },
  },
};

export const PLAN_IDS = ["free", "bronze", "silver", "gold"];
export const PAID_PLAN_IDS = ["bronze", "silver", "gold"];

export const getPlanConfig = (planId) => {
  if (!planId) return null;
  const normalized = String(planId).trim().toLowerCase();
  return PLANS[normalized] || null;
};

export const listPublicPlans = () =>
  PLAN_IDS.map((id) => {
    const plan = PLANS[id];
    return {
      id: plan.id,
      name: plan.name,
      priceInPaise: plan.priceInPaise,
      priceInInr: plan.priceInInr,
      displayPrice: plan.displayPrice,
      postLimit: plan.postLimit,
      isUnlimited: plan.isUnlimited,
      description: plan.description,
      features: plan.features,
      supportsAutoRenewal: Boolean(plan.razorpayPlanId),
    };
  });

export default PLANS;
