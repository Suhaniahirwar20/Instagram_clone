import { UAParser } from "ua-parser-js";

export const getDeviceInfo = (req) => {
  // Get browser information sent with the request
  const userAgent = req.headers["user-agent"] || "";

  // Parse the User-Agent string
  const parser = new UAParser(userAgent);
  const result = parser.getResult();

  // Detect browser
  const browser = result.browser.name || "Unknown";

  // Detect operating system
  const operatingSystem = result.os.name || "Unknown";

  // Detect device type
  let deviceType = "Desktop";

  if (result.device.type === "mobile") {
    deviceType = "Mobile";
  }

  return {
    browser,
    operatingSystem,
    deviceType,
    userAgent,
  };
};
