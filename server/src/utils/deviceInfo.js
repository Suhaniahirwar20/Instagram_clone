import { UAParser } from "ua-parser-js";

export const getDeviceInfo = (req) => {
  const userAgent = req.headers["user-agent"] || "";

  const parser = new UAParser(userAgent);
  const result = parser.getResult();

  const browser = result.browser.name || "Unknown";
  const operatingSystem = result.os.name || "Unknown";

  const deviceType =
    result.device.type === "mobile" ||
    result.device.type === "tablet"
      ? "Mobile"
      : "Desktop";

  return {
    browser,
    operatingSystem,
    deviceType,
    userAgent,
  };
};