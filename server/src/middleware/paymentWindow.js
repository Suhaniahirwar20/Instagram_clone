export const IST_WINDOW_START_HOUR = 5; // 5:00 AM IST
export const IST_WINDOW_END_HOUR = 11; // 11:00 AM IST (exclusive upper bound: up to 10:59:59 AM)

export const getISTWindowStatus = (referenceDate = new Date()) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(referenceDate);

  const getPart = (type) =>
    Number(parts.find((p) => p.type === type)?.value ?? 0);

  const hour = getPart("hour") % 24;
  const minute = getPart("minute");
  const second = getPart("second");

  const istTime = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(referenceDate);

  const windowOpen =
    hour >= IST_WINDOW_START_HOUR && hour < IST_WINDOW_END_HOUR;

  return {
    windowOpen,
    hour,
    minute,
    second,
    istTime,
    allowedWindow: "5:00 AM – 11:00 AM IST",
  };
};

export const enforcePaymentWindowIST = (req, res, next) => {
  const istStatus = getISTWindowStatus();

  if (!istStatus.windowOpen) {
    return res.status(403).json({
      success: false,
      code: "PAYMENT_WINDOW_CLOSED",
      message:
        "Payments are currently unavailable. Transactions are only accepted between 5:00 AM and 11:00 AM IST.",
      istTime: istStatus.istTime,
      windowOpen: false,
      allowedWindow: istStatus.allowedWindow,
    });
  }

  req.istStatus = istStatus;
  next();
};

export default enforcePaymentWindowIST;
