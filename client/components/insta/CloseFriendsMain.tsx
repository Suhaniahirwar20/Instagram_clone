"use client";

import { useState, useEffect, useCallback } from "react";
import { ChevronLeft, Search, Check, Users, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import axiosInstance from "@/lib/axios";
import useAuthStore from "@/store/authStore";

export default function CloseFriendsMain() {
  const t = useTranslations("Common");
  const router = useRouter();
  const currentUser = useAuthStore((state: any) => state.user);
  const currentUserId = currentUser?._id;

  const [closeFriends, setCloseFriends] = useState<any[]>([]);
  const [followers, setFollowers] = useState<any[]>([]);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const cfRes = await axiosInstance.get("/stories/close-friends");
      setCloseFriends(cfRes.data.closeFriends || []);

      if (currentUserId) {
        const folRes = await axiosInstance
          .get(`/follow/${currentUserId}/followers`)
          .catch(() => ({ data: { followers: [] } }));
        setFollowers(folRes.data.followers || []);
      }
    } catch (error) {
      console.error("Load close friends error:", error);
    } finally {
      setLoading(false);
    }
  }, [currentUserId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Live search when typing
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const res = await axiosInstance.get(
          `/stories/close-friends/search?q=${encodeURIComponent(trimmed)}`,
        );
        setSearchResults(res.data.users || []);
      } catch (err) {
        console.error("Search close friends error:", err);
      } finally {
        setSearching(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  const closeFriendIds = new Set(
    closeFriends.map((item) => item.closeFriend?._id).filter(Boolean),
  );

  const handleToggleFriend = async (targetUser: any) => {
    const friendId = targetUser._id;
    if (busyId) return;

    try {
      setBusyId(friendId);
      if (closeFriendIds.has(friendId)) {
        await axiosInstance.delete(`/stories/close-friends/${friendId}`);
        setCloseFriends((prev) =>
          prev.filter((item) => item.closeFriend?._id !== friendId),
        );
      } else {
        const res = await axiosInstance.post(
          `/stories/close-friends/${friendId}`,
        );
        setCloseFriends((prev) => [
          {
            _id: res.data.closeFriend?._id || friendId,
            closeFriend: targetUser,
          },
          ...prev,
        ]);
      }
    } catch (error) {
      console.error("Toggle close friend error:", error);
    } finally {
      setBusyId(null);
    }
  };

  // Show search results when searching, otherwise Close Friends + Followers
  const mergedUsersMap = new Map<string, any>();
  if (searchQuery.trim()) {
    searchResults.forEach((u) => {
      if (u?._id && u._id !== currentUserId) mergedUsersMap.set(u._id, u);
    });
  } else {
    closeFriends.forEach((item) => {
      if (item.closeFriend?._id) {
        mergedUsersMap.set(item.closeFriend._id, item.closeFriend);
      }
    });
    followers.forEach((item) => {
      const u = item.follower || item;
      if (u?._id && u._id !== currentUserId) {
        mergedUsersMap.set(u._id, u);
      }
    });
  }

  const displayUsers = Array.from(mergedUsersMap.values());

  return (
    <main className="md:pl-[362px] xl:pl-[534px] min-h-screen bg-ig-surface text-ig-text pb-20">
      <div className="max-w-[660px] mx-auto px-5 sm:px-8 pt-6 md:pt-9">
        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <button
            type="button"
            onClick={() => router.back()}
            className="p-1 -ml-1 text-ig-text hover:opacity-70 transition-opacity"
            aria-label={t("back")}
          >
            <ChevronLeft size={24} strokeWidth={2.2} />
          </button>
          <h1 className="text-xl font-bold tracking-tight">
            {t("closeFriends")}
          </h1>
        </div>

        {/* Subtitle */}
        <p className="text-sm text-ig-muted mb-5">
          {t("closeFriendsSubtitle")}{" "}
          <button
            type="button"
            onClick={() => setShowHowItWorks(true)}
            className="text-[#0095f6] font-medium hover:underline"
          >
            {t("howItWorks")}
          </button>
        </p>

        {/* Search bar */}
        <div className="relative mb-6">
          <Search
            size={17}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ig-muted pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t("search")}
            className="w-full rounded-xl bg-ig-input pl-10 pr-9 py-2.5 text-sm text-ig-text placeholder:text-ig-muted outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-ig-muted hover:text-ig-text"
              aria-label={t("clearSearch")}
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* User list with circular blue check toggles */}
        {loading || searching ? (
          <div className="space-y-4">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center justify-between py-1">
                <div className="flex items-center gap-3.5">
                  <div className="w-11 h-11 rounded-full bg-ig-hover animate-pulse" />
                  <div className="space-y-1.5">
                    <div className="w-32 h-3.5 rounded bg-ig-hover animate-pulse" />
                    <div className="w-24 h-3 rounded bg-ig-hover animate-pulse" />
                  </div>
                </div>
                <div className="w-6 h-6 rounded-full bg-ig-hover animate-pulse" />
              </div>
            ))}
          </div>
        ) : displayUsers.length === 0 ? (
          <div className="text-center py-16 space-y-2">
            <Users size={32} className="mx-auto text-ig-muted" />
            <p className="text-sm font-medium text-ig-text">
              {searchQuery.trim()
                ? t("noMatchingUsersFound")
                : t("noCloseFriendsYet")}
            </p>
            <p className="text-xs text-ig-muted">
              {t("closeFriendsEmptyHint")}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {displayUsers.map((person) => {
              const isAdded = closeFriendIds.has(person._id);
              const isBusy = busyId === person._id;

              return (
                <button
                  key={person._id}
                  type="button"
                  disabled={isBusy}
                  onClick={() => handleToggleFriend(person)}
                  className="w-full flex items-center justify-between gap-3 py-1.5 px-2 -mx-2 rounded-xl hover:bg-ig-hover/60 transition-colors text-left"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={person.profilePicture || "/default-avatar.png"}
                      alt={person.username}
                      className="w-11 h-11 rounded-full object-cover shrink-0 border border-ig-border"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ig-text truncate">
                        {person.username}
                      </p>
                      {person.fullName && (
                        <p className="text-sm text-ig-muted truncate">
                          {person.fullName}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Instagram-style circular blue check toggle */}
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-all ${
                      isAdded
                        ? "bg-[#3851ff] text-white"
                        : "border border-ig-border bg-transparent"
                    }`}
                  >
                    {isAdded && <Check size={14} strokeWidth={3} />}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* "How it works" dialog */}
      {showHowItWorks && (
        <div
          className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowHowItWorks(false)}
        >
          <div
            className="w-full max-w-sm bg-ig-surface border border-ig-border rounded-2xl p-6 text-center space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-full bg-[#00c853]/15 text-[#00c853] flex items-center justify-center mx-auto">
              <Check size={24} strokeWidth={2.5} />
            </div>
            <h2 className="text-base font-bold text-ig-text">
              {t("howCloseFriendsWorksTitle")}
            </h2>
            <p className="text-xs text-ig-muted leading-relaxed">
              {t("howCloseFriendsWorksDesc")}
            </p>
            <button
              type="button"
              onClick={() => setShowHowItWorks(false)}
              className="w-full mt-2 py-2.5 rounded-xl bg-[#0095f6] text-white text-sm font-semibold hover:bg-[#1877f2]"
            >
              {t("gotIt")}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
