
import axios from "axios";
import useAuthStore from "@/store/authStore";

const rawUrl = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:5000";
const axiosInstance = axios.create({
  baseURL: `${rawUrl.replace(/\/$/, "")}/api`,
  withCredentials: true,
});

// Attach access token to requests
axiosInstance.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("accessToken");

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => Promise.reject(error),
);

// Shared promise: prevents multiple simultaneous refresh requests
let refreshPromise: Promise<string> | null = null;

const logoutAndRedirect = async () => {
  try {
    await useAuthStore.getState().logout();
  } catch {
    // Ignore logout errors during forced redirect
  }

  const pathname = window.location.pathname;
  if (
    pathname !== "/login" &&
    pathname !== "/signup" &&
    pathname !== "/admin/login"
  ) {
    window.location.assign(
      pathname.startsWith("/admin") ? "/admin/login" : "/login",
    );
  }
};

// Handle expired or invalid access tokens
axiosInstance.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as
      | (typeof error.config & { _retry?: boolean })
      | undefined;

    const status = error.response?.status;
    const requestUrl = originalRequest?.url || "";

    const isAuthRequest =
      requestUrl.includes("/auth/login") ||
      requestUrl.includes("/auth/register") ||
      requestUrl.includes("/auth/verify-otp") ||
      requestUrl.includes("/auth/resend-otp") ||
      requestUrl.includes("/auth/refresh") ||
      requestUrl.includes("/auth/logout");

    if (
      typeof window === "undefined" ||
      status !== 401 ||
      isAuthRequest ||
      !originalRequest
    ) {
      return Promise.reject(error);
    }

    // Prevent retrying the same request repeatedly
    if (originalRequest._retry) {
      logoutAndRedirect();
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      // Reuse an existing refresh request if one is already running
      if (!refreshPromise) {
        refreshPromise = axiosInstance
          .post("/auth/refresh")
          .then((response) => {
            const newAccessToken = response.data.accessToken;

            if (!newAccessToken) {
              throw new Error("New access token was not received.");
            }

            // Save the new token in localStorage and Zustand
            localStorage.setItem("accessToken", newAccessToken);
            useAuthStore.setState({ token: newAccessToken });

            return newAccessToken;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const newAccessToken = await refreshPromise;

      // Retry the original request with the new access token
      originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;

      return axiosInstance(originalRequest);
    } catch (refreshError) {
      logoutAndRedirect();
      return Promise.reject(refreshError);
    }
  },
);

export default axiosInstance;
