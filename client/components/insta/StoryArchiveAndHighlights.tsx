"use client";

import { useState, useEffect, useCallback } from "react";
import {
  X,
  BarChart2,
  Check,
  Users,
  Search,
  Sparkles,
  Archive,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import axiosInstance from "@/lib/axios";
import StoryAnalyticsModal from "./StoryAnalyticsModal";

/* ============================================================================
1. STORY ARCHIVE MODAL (View Expired Stories + Analytics + Add to Highlight)
   ============================================================================ */
export function StoryArchiveModal({
  onClose,
  onOpenCreateHighlight,
  socket,
}: {
  onClose: () => void;
  onOpenCreateHighlight: (preselectedStoryId?: string) => void;
  socket?: any;
}) {
  const t = useTranslations("Common");
  const locale = useLocale();
  const [archivedStories, setArchivedStories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [analyticsStoryId, setAnalyticsStoryId] = useState<string | null>(null);

  useEffect(() => {
    const fetchArchive = async () => {
      try {
        setLoading(true);
        const res = await axiosInstance.get("/stories/archived");
        setArchivedStories(res.data.stories || []);
      } catch (error) {
        console.error("Fetch archived stories error:", error);
      } finally {
        setLoading(false);
      }
    };
    void fetchArchive();
  }, []);

  return (
    <div className="fixed inset-0 z-[210] bg-black/75 flex items-center justify-center p-4">
      <div className="bg-ig-surface border border-ig-border rounded-2xl w-full max-w-[680px] max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-ig-border">
          <div className="flex items-center gap-2">
            <Archive size={18} className="text-ig-text" />
            <h2 className="text-base font-semibold text-ig-text">
              {t("storyArchiveCount", { count: archivedStories.length })}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            {archivedStories.length > 0 && (
              <button
                onClick={() => onOpenCreateHighlight()}
                className="flex items-center gap-1.5 bg-[#0095f6] hover:bg-[#1877f2] text-white text-xs font-semibold px-3 py-1.5 rounded-lg"
              >
                <Sparkles size={14} />
                {t("newHighlight")}
              </button>
            )}
            <button
              onClick={onClose}
              aria-label={t("close")}
              className="p-1 text-ig-text hover:opacity-70"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <p className="text-center text-sm text-ig-muted py-12">
              {t("loadingArchivedStories")}
            </p>
          ) : archivedStories.length === 0 ? (
            <div className="text-center py-16 space-y-2">
              <Archive size={36} className="mx-auto text-ig-muted" />
              <p className="text-base font-semibold text-ig-text">
                {t("noArchivedStoriesYet")}
              </p>
              <p className="text-xs text-ig-muted max-w-xs mx-auto">
                {t("noArchivedStoriesDesc")}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {archivedStories.map((story) => {
                const firstSlide = story.media?.[0];
                if (!firstSlide) return null;

                const totalViews = (story.media || []).reduce(
                  (acc: number, m: any) => acc + (m.stats?.totalViews || 0),
                  0,
                );

                return (
                  <div
                    key={story._id}
                    className="relative aspect-[9/16] rounded-xl overflow-hidden bg-black group border border-ig-border"
                  >
                    {firstSlide.type === "video" ? (
                      <video
                        src={firstSlide.url}
                        className="w-full h-full object-cover"
                        muted
                      />
                    ) : (
                      <img
                        src={firstSlide.url}
                        alt={t("archivedStory")}
                        className="w-full h-full object-cover"
                      />
                    )}

                    {/* Date badge */}
                    <div className="absolute top-2 left-2 bg-black/65 backdrop-blur-sm text-white text-[10px] font-semibold px-2 py-0.5 rounded-md">
                      {new Date(story.createdAt).toLocaleDateString(locale, {
                        month: "short",
                        day: "numeric",
                      })}
                    </div>

                    {story.media.length > 1 && (
                      <div className="absolute top-2 right-2 bg-black/65 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-md">
                        {t("slidesCount", { count: story.media.length })}
                      </div>
                    )}

                    {/* Bottom actions */}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-2 flex items-center justify-between gap-1">
                      <button
                        onClick={() => setAnalyticsStoryId(story._id)}
                        className="flex items-center gap-1 bg-white/20 hover:bg-white/30 text-white text-[11px] font-semibold px-2 py-1 rounded-md"
                        title={t("viewAnalytics")}
                      >
                        <BarChart2 size={12} />
                        {totalViews}
                      </button>

                      <button
                        onClick={() => onOpenCreateHighlight(story._id)}
                        className="bg-[#0095f6] hover:bg-[#1877f2] text-white text-[11px] font-semibold px-2 py-1 rounded-md"
                        title={t("addToHighlight")}
                      >
                        {t("addHighlightShort")}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {analyticsStoryId && (
        <StoryAnalyticsModal
          storyId={analyticsStoryId}
          socket={socket}
          onClose={() => setAnalyticsStoryId(null)}
        />
      )}
    </div>
  );
}

/* ============================================================================
2. CREATE HIGHLIGHT MODAL (Select from Active + Archived Stories)
   ============================================================================ */
export function CreateHighlightModal({
  initialSelectedStoryId,
  onClose,
  onCreated,
}: {
  initialSelectedStoryId?: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const t = useTranslations("Common");
  const [title, setTitle] = useState("");
  const [allOwnStories, setAllOwnStories] = useState<any[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    initialSelectedStoryId ? new Set([initialSelectedStoryId]) : new Set(),
  );
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadStories = async () => {
      try {
        setLoading(true);
        const [activeRes, archivedRes] = await Promise.all([
          axiosInstance.get("/stories"),
          axiosInstance.get("/stories/archived"),
        ]);

        const archived = archivedRes.data.stories || [];
        // Keep only stories belonging to current user from active feed
        const archivedIds = new Set(archived.map((s: any) => s._id));
        const activeOwn = (activeRes.data.stories || []).filter(
          (s: any) => !archivedIds.has(s._id),
        );

        // Combine archived + active (backend validates ownership on submit)
        setAllOwnStories([...archived, ...activeOwn]);
      } catch (err) {
        console.error("Load stories for highlight error:", err);
      } finally {
        setLoading(false);
      }
    };
    void loadStories();
  }, []);

  const toggleStory = (storyId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(storyId)) next.delete(storyId);
      else next.add(storyId);
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError(t("enterHighlightTitleError"));
      return;
    }
    if (selectedIds.size === 0) {
      setError(t("selectAtLeastOneStoryError"));
      return;
    }

    const storyArray = Array.from(selectedIds);
    const coverStory = allOwnStories.find((s) => s._id === storyArray[0]);
    const coverImage = coverStory?.media?.[0]?.url || "";

    try {
      setSubmitting(true);
      setError("");
      await axiosInstance.post("/stories/highlights", {
        title: title.trim(),
        stories: storyArray,
        coverImage,
      });
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || t("failedToCreateHighlight"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[220] bg-black/75 flex items-center justify-center p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-ig-surface border border-ig-border rounded-2xl w-full max-w-[540px] max-h-[85vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-ig-border">
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="text-ig-text hover:opacity-70"
          >
            <X size={20} />
          </button>
          <h3 className="text-sm font-semibold text-ig-text">
            {t("newHighlight")}
          </h3>
          <button
            type="submit"
            disabled={submitting}
            className="text-sm font-semibold text-[#0095f6] hover:opacity-80 disabled:opacity-40"
          >
            {submitting ? t("saving") : t("done")}
          </button>
        </div>

        <div className="p-4 border-b border-ig-border">
          <input
            type="text"
            maxLength={30}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t("highlightNamePlaceholder")}
            className="w-full bg-ig-hover border border-ig-border rounded-lg px-3 py-2 text-sm text-ig-text focus:outline-none focus:border-[#0095f6]"
          />
          {error && <p className="text-xs text-red-500 mt-1.5">{error}</p>}
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          <p className="text-xs font-semibold text-ig-muted uppercase tracking-wider mb-3">
            {t("selectStoriesCount", { count: selectedIds.size })}
          </p>

          {loading ? (
            <p className="text-center text-sm text-ig-muted py-10">
              {t("loadingYourStories")}
            </p>
          ) : allOwnStories.length === 0 ? (
            <p className="text-center text-sm text-ig-muted py-10">
              {t("noStoriesForHighlight")}
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2.5">
              {allOwnStories.map((story) => {
                const firstSlide = story.media?.[0];
                if (!firstSlide) return null;
                const isSelected = selectedIds.has(story._id);

                return (
                  <button
                    type="button"
                    key={story._id}
                    onClick={() => toggleStory(story._id)}
                    className={`relative aspect-[9/16] rounded-xl overflow-hidden border-2 transition-all ${
                      isSelected
                        ? "border-[#0095f6] scale-[0.98]"
                        : "border-transparent opacity-80 hover:opacity-100"
                    }`}
                  >
                    {firstSlide.type === "video" ? (
                      <video
                        src={firstSlide.url}
                        className="w-full h-full object-cover"
                        muted
                      />
                    ) : (
                      <img
                        src={firstSlide.url}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    )}

                    <div
                      className={`absolute top-2 right-2 w-6 h-6 rounded-full flex items-center justify-center border ${
                        isSelected
                          ? "bg-[#0095f6] border-[#0095f6] text-white"
                          : "bg-black/40 border-white text-transparent"
                      }`}
                    >
                      <Check size={14} strokeWidth={3} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </form>
    </div>
  );
}

/* ============================================================================
3. CLOSE FRIENDS MANAGER MODAL
   ============================================================================ */
export function CloseFriendsModal({
  currentUserId,
  onClose,
}: {
  currentUserId: string;
  onClose: () => void;
}) {
  const t = useTranslations("Common");
  const [closeFriends, setCloseFriends] = useState<any[]>([]);
  const [followers, setFollowers] = useState<any[]>([]);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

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

  // Live backend search when typing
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
        console.error("Search users error:", err);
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

  // Build display list: search results if searching, otherwise Close Friends + Followers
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
    <div className="fixed inset-0 z-[210] bg-black/75 flex items-center justify-center p-4">
      <div className="bg-ig-surface border border-ig-border rounded-2xl w-full max-w-[440px] max-h-[80vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-ig-border">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00c853]" />
            <h3 className="text-sm font-semibold text-ig-text">
              {t("closeFriendsCount", { count: closeFriendIds.size })}
            </h3>
          </div>
          <button
            onClick={onClose}
            aria-label={t("close")}
            className="text-ig-text hover:opacity-70"
          >
            <X size={20} />
          </button>
        </div>

        <p className="px-4 pt-2.5 text-xs text-ig-muted">
          {t("closeFriendsNoNotifications")}
        </p>

        <div className="p-3 border-b border-ig-border">
          <div className="relative">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-ig-muted"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t("searchUsersToAdd")}
              className="w-full bg-ig-hover rounded-lg pl-9 pr-3 py-2 text-sm text-ig-text focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading || searching ? (
            <p className="text-center text-sm text-ig-muted py-8">
              {t("loading")}
            </p>
          ) : displayUsers.length === 0 ? (
            <div className="text-center py-10 space-y-1">
              <Users size={28} className="mx-auto text-ig-muted" />
              <p className="text-sm text-ig-muted">
                {searchQuery.trim()
                  ? t("noMatchingUsersFound")
                  : t("searchUsernameForCloseFriends")}
              </p>
            </div>
          ) : (
            displayUsers.map((person) => {
              const isAdded = closeFriendIds.has(person._id);
              return (
                <div
                  key={person._id}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={person.profilePicture || "/default-avatar.png"}
                      alt={person.username}
                      className="w-10 h-10 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ig-text truncate">
                        {person.username}
                      </p>
                      {person.fullName && (
                        <p className="text-xs text-ig-muted truncate">
                          {person.fullName}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busyId === person._id}
                    onClick={() => handleToggleFriend(person)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      isAdded
                        ? "bg-ig-hover text-ig-text border border-ig-border hover:bg-ig-border"
                        : "bg-[#00c853] text-white hover:opacity-90"
                    }`}
                  >
                    {isAdded ? t("remove") : t("add")}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
