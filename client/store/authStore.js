import { create } from "zustand";
import axiosInstance from "@/lib/axios";
import useSubscriptionStore from "@/store/subscriptionStore";

const useAuthStore = create((set) => ({
  user: null,
  token: null,
  loading: false,
  isInitialized: false,

  login: ({ user, token }) => {
    localStorage.setItem("accessToken", token);
    localStorage.setItem("user", JSON.stringify(user));

    const supportedLanguages = ["en", "es", "hi", "pt", "zh", "fr"];

    const language = supportedLanguages.includes(user.language)
      ? user.language
      : "en";

    document.cookie = `NEXT_LOCALE=${language}; path=/; max-age=31536000; SameSite=Lax`;

    document.documentElement.lang = language;

    if (user?.subscription) {
      useSubscriptionStore.getState().setSubscription(user.subscription);
    }

    set({
      user,
      token,
      isInitialized: true,
    });
  },

  logout: () => {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("user");
    useSubscriptionStore.getState().reset();

    set({
      user: null,
      token: null,
      isInitialized: true,
    });
  },

  loadUser: async () => {
    try {
      const token = localStorage.getItem("accessToken");
      const savedUser = localStorage.getItem("user");

      if (!token) {
        set({
          user: null,
          token: null,
          loading: false,
          isInitialized: true,
        });
        return;
      }

      // Show cached user while fetching fresh account data
      set({
        token,
        user: savedUser ? JSON.parse(savedUser) : null,
        loading: true,
      });

      // Fetch latest authenticated user from backend
      const response = await axiosInstance.get("/auth/me");

      const freshUser = response.data.user;

      // Synchronize Zustand and localStorage
      localStorage.setItem("user", JSON.stringify(freshUser));

      if (freshUser?.subscription) {
        useSubscriptionStore.getState().setSubscription(freshUser.subscription);
      }

      set({
        user: freshUser,
        token,
        loading: false,
        isInitialized: true,
      });
    } catch (error) {
      console.error("Load user error:", error);
      console.error("Error response:", error.response?.data);
      console.error("Status code:", error.response?.status);
      console.error("Request URL:", error.config?.url);

      set({
        loading: false,
        isInitialized: true,
      });
    }
  },

  setUser: (user) => {
    localStorage.setItem("user", JSON.stringify(user));
    set({ user });
  },
}));

export default useAuthStore;
