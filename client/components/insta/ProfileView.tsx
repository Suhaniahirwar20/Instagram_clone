"use client";
import { formatLikeCount, Post } from "@/lib/mock-data";
import {
  Grid3x3,
  Film,
  Bookmark,
  Tag,
  Settings,
  MoreHorizontal,
  Heart,
  MessageCircle,
  UserPlus,
  UserCheck,
  ChevronLeft,
  ShieldCheck,
  Monitor,
  Smartphone,
  Laptop,
  Star,
  Trash2,
  Crown,
  LogOut,
  UserRound,
} from "lucide-react";
import { socket } from "@/lib/socket";
import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import Sidebar from "./Sidebar";
import StoryViewer from "./StoryViewer";
import { StoryGroup } from "./Stories";
import {
  StoryArchiveModal,
  CreateHighlightModal,
  CloseFriendsModal,
} from "./StoryArchiveAndHighlights";
import axiosInstance from "@/lib/axios";
import { useTranslations, useLocale } from "next-intl";
import useStoryStore from "@/store/storyStore";
import useSubscriptionStore from "@/store/subscriptionStore";

type Tab = "posts" | "reels" | "saved" | "tagged" | "login-activity";

const ProfileView = ({ user, isOwnProfile }: any) => {
  const router = useRouter();
  const t = useTranslations("Common");
  const locale = useLocale();

  const [activeTab, setActiveTab] = useState<Tab>("posts");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [following, setFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(user.user.followersCount);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);

  const [loginHistory, setLoginHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);

  const [highlights, setHighlights] = useState<any[]>([]);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [createHighlightOpen, setCreateHighlightOpen] = useState(false);
  const [preselectedStoryId, setPreselectedStoryId] = useState<
    string | undefined
  >();
  const [closeFriendsOpen, setCloseFriendsOpen] = useState(false);
  const [highlightViewerOpen, setHighlightViewerOpen] = useState(false);
  const [highlightViewerIndex, setHighlightViewerIndex] = useState(0);
  const [profileStoryOpen, setProfileStoryOpen] = useState(false);
  const [profileStoryGroup, setProfileStoryGroup] = useState<StoryGroup | null>(
    null,
  );
  const hasActiveStory = useStoryStore((s) => s.hasActiveStory(user.user._id));
  const hasUnviewedStory = useStoryStore((s) =>
    s.hasUnviewedStory(user.user._id),
  );

  const fetchStoryStatus = useStoryStore((s) => s.fetchStoryStatus);
  const storeSubscription = useSubscriptionStore((s) => s.subscription);
  const fetchSubscription = useSubscriptionStore((s) => s.fetchSubscription);
  const activeSubscription =
    (isOwnProfile ? storeSubscription : null) || user?.subscription || null;

  useEffect(() => {
    void fetchStoryStatus();
    if (isOwnProfile) {
      void fetchSubscription();
    }
  }, [fetchStoryStatus, fetchSubscription, isOwnProfile]);

  useEffect(() => {
    if (!isOwnProfile || activeTab !== "login-activity") return;

    const fetchLoginHistory = async () => {
      setHistoryLoading(true);
      setHistoryError("");

      try {
        const res = await axiosInstance.get(
          `/auth/login-history?page=${historyPage}`,
        );

        setLoginHistory(res.data.history || []);
        setHistoryTotalPages(res.data.pagination?.totalPages || 1);
      } catch (error) {
        console.error("Login history error:", error);
        setHistoryError(t("unableToLoadLoginHistory"));
      } finally {
        setHistoryLoading(false);
      }
    };

    void fetchLoginHistory();
  }, [activeTab, isOwnProfile, historyPage, t]);

  const fetchHighlights = async () => {
    try {
      const url = isOwnProfile
        ? "/stories/highlights"
        : `/stories/highlights?userId=${user.user._id}`;
      const res = await axiosInstance.get(url);
      setHighlights(res.data.highlights || []);
    } catch (error) {
      console.error("Fetch highlights error:", error);
    }
  };

  useEffect(() => {
    if (user?.user?._id) {
      void fetchHighlights();
    }
  }, [user?.user?._id, isOwnProfile]);

  const handleAvatarClick = async () => {
    if (!hasActiveStory) return;
    try {
      const res = await axiosInstance.get("stories");
      const allStories = res.data.stories || [];
      useStoryStore
        .getState()
        .syncFromBackend(allStories, res.data.viewedSlideIds || []);

      const userStories = allStories.filter(
        (s: any) => String(s.user?._id || s.user) === String(user.user._id),
      );
      if (userStories.length === 0) return;

      const slides = userStories.flatMap((s: any) =>
        (s.media || []).map((m: any) => ({
          _id: `${s._id}:${m._id}`,
          storyId: s._id,
          mediaId: m._id,
          url: m.url,
          type: m.type || "image",
          createdAt: s.createdAt,
          caption: s.caption,
        })),
      );

      if (slides.length === 0) return;

      setProfileStoryGroup({
        user: {
          _id: user.user._id,
          username: user.user.username,
          profilePic: user.user.profilePicture,
          fullName: user.user.fullName,
        },
        slides,
      });
      setProfileStoryOpen(true);
    } catch (error) {
      console.error("Open profile story error:", error);
    }
  };

  const handleDeleteHighlight = async (
    e: React.MouseEvent,
    highlightId: string,
  ) => {
    e.stopPropagation();
    try {
      await axiosInstance.delete(`/stories/highlights/${highlightId}`);
      setHighlights((prev) => prev.filter((h) => h._id !== highlightId));
    } catch (error) {
      console.error("Delete highlight error:", error);
    }
  };

  // Map highlights into StoryGroup[] so they play inside StoryViewer
  const highlightGroups: StoryGroup[] = highlights
    .filter((h) => h.stories?.length > 0)
    .map((h) => ({
      user: {
        _id: user.user._id,
        username: h.title,
        profilePic:
          h.coverImage ||
          h.stories?.[0]?.media?.[0]?.url ||
          user.user.profilePicture,
      },
      slides: h.stories.flatMap((story: any) =>
        (story.media || []).map((m: any) => ({
          storyId: story._id,
          mediaId: m._id,
          url: m.url,
          type: m.type,
          duration: m.duration || (m.type === "video" ? 15 : 5),
          privacy: "public",
          createdAt: story.createdAt,
          expiresAt: story.expiresAt,
        })),
      ),
    }));

  const posts = user.posts;

  const handleFollowToggle = async () => {
    try {
      if (following) {
        await axiosInstance.delete(`/follow/${user.user._id}`);

        setFollowing(false);
        setFollowerCount((prev: number) => Math.max(0, prev - 1));
      } else {
        await axiosInstance.post(`/follow/${user.user._id}`);

        setFollowing(true);
        setFollowerCount((prev: number) => prev + 1);
      }
    } catch (error) {
      console.error("Follow error:", error);
    }
  };

  const handleMessageClick = () => {
    router.push(`/messages?userId=${user.user._id}`);
  };

  const handleLogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);

    try {
      await axiosInstance.post("/auth/logout");

      // Clear authentication state using your existing logout flow.
      router.replace("/login");
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      setLoggingOut(false);
      setMobileMenuOpen(false);
    }
  };

  const tabs = [
    { id: "posts" as Tab, icon: Grid3x3, label: t("posts") },
    { id: "reels" as Tab, icon: Film, label: t("reels") },
    ...(isOwnProfile
      ? [{ id: "saved" as Tab, icon: Bookmark, label: t("saved") }]
      : []),
    { id: "tagged" as Tab, icon: Tag, label: t("tagged") },
    ...(isOwnProfile
      ? [
          {
            id: "login-activity" as Tab,
            icon: ShieldCheck,
            label: t("loginActivity"),
          },
        ]
      : []),
  ];

  const failureReasonKeys: Record<string, string> = {
    "Invalid email": "invalidEmailReason",
    "Incorrect password": "incorrectPasswordReason",
    "Mobile login outside allowed time": "mobileLoginTimeReason",
    "OTP email could not be sent": "otpEmailFailedReason",
    "Login verification expired": "loginVerificationExpiredReason",
    "OTP expired": "otpExpiredReason",
    "Maximum OTP attempts reached": "maxOtpAttemptsReason",
    "Maximum total verification attempts reached": "maxTotalAttemptsReason",
    "Incorrect OTP": "incorrectOtpReason",
    "Resent OTP email could not be sent": "resendOtpEmailFailedReason",
  };

  const deviceTypeKeys: Record<string, string> = {
    Mobile: "mobile",
    Laptop: "laptop",
    Desktop: "desktop",
    Unknown: "unknownDevice",
  };

  return (
    <div className="bg-ig-surface md:bg-ig-ig min-h-screen">
      {/* Mobile top header */}
      <header className="md:hidden fixed top-0 left-0 right-0 bg-ig-surface border-b border-ig-border z-50 h-[44px] flex items-center justify-between px-3">
        <button
          onClick={() => router.back()}
          className="p-1 text-ig-text active:opacity-60 transition-opacity"
        >
          <ChevronLeft size={24} strokeWidth={1.5} />
        </button>
        <div className="flex items-center gap-1.5">
          <span className="text-sm font-semibold text-ig-text">
            {user.user.username}
          </span>
          {user.user.isVerified && (
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              className="text-[#0095f6] fill-current"
            >
              <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm-1.177 14.232l-3.536-3.536 1.414-1.414 2.122 2.121 4.596-4.596 1.414 1.414-5.01 5.011z" />
            </svg>
          )}
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-label={t("profileOptions")}
          aria-expanded={mobileMenuOpen}
          className="p-1 text-ig-text active:opacity-60 transition-opacity"
        >
          <MoreHorizontal size={22} strokeWidth={1.5} />
        </button>
      </header>
      {isOwnProfile && mobileMenuOpen && (
        <div className="md:hidden fixed top-[44px] right-3 z-[60] w-48 rounded-xl border border-ig-border bg-ig-surface shadow-xl overflow-hidden">
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm font-medium text-red-500 hover:bg-ig-hover disabled:opacity-50"
          >
            <LogOut size={18} />
            {loggingOut ? t("loggingOut") : t("logOut")}
          </button>
        </div>
      )}
      <Sidebar />
      <div className="md:pl-[72px] xl:pl-[244px] pt-[44px] md:pt-0 pb-[56px] md:pb-0">
        <div className="max-w-[935px] mx-auto px-4 py-4 md:py-8">
          {/* Profile header */}
          <div className="flex gap-5 md:gap-16 items-center md:items-start mb-3 md:mb-10">
            {/* Avatar */}
            <div className="shrink-0 relative">
              <div
                onClick={handleAvatarClick}
                className={`rounded-full ${
                  hasActiveStory
                    ? hasUnviewedStory
                      ? "p-[3px] story-gradient cursor-pointer"
                      : "p-[2px] bg-[#c7c7c7] cursor-pointer"
                    : ""
                }`}
              >
                <div
                  className={`rounded-full bg-ig-surface ${
                    hasActiveStory ? "p-[3px]" : ""
                  }`}
                >
                  {user.user.profilePicture ? (
                    <img
                      src={user.user.profilePicture}
                      alt={user.user.username}
                      className="w-[77px] h-[77px] sm:w-[86px] sm:h-[86px] md:w-[150px] md:h-[150px] rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-[77px] h-[77px] sm:w-[86px] sm:h-[86px] md:w-[150px] md:h-[150px] rounded-full bg-ig-hover flex items-center justify-center">
                      <UserRound className="w-9 h-9 md:w-16 md:h-16 text-ig-muted" />
                    </div>
                  )}
                </div>
              </div>
              {isOwnProfile && !hasActiveStory && (
                <button
                  type="button"
                  onClick={() => router.push("/")}
                  aria-label={t("addStory")}
                  title={t("addStory")}
                  className="absolute bottom-0 right-0 md:bottom-1 md:right-1 w-6 h-6 md:w-8 md:h-8 rounded-full bg-[#0095f6] text-white border-2 border-ig-surface flex items-center justify-center shadow hover:bg-[#1877f2] transition-colors"
                >
                  <span className="text-base md:text-lg font-semibold leading-none">
                    +
                  </span>
                </button>
              )}
            </div>

            {/* Stats row — mobile (next to avatar, like Instagram mobile) */}
            <div className="md:hidden flex-1 flex justify-around items-center">
              {[
                { label: t("posts"), value: posts.length },
                { label: t("followers"), value: followerCount },
                { label: t("followingCount"), value: user.user.followingCount },
              ].map(({ label, value }) => (
                <button
                  key={label}
                  className="flex flex-col items-center gap-0.5 px-1"
                >
                  <span className="text-base font-semibold text-ig-text leading-tight">
                    {formatLikeCount(value)}
                  </span>
                  <span className="text-xs text-ig-text leading-tight">
                    {label}
                  </span>
                </button>
              ))}
            </div>

            {/* Info — desktop */}
            <div className="hidden md:block flex-1 min-w-0 pt-3">
              {/* Username row */}
              <div className="flex items-center gap-2 mb-3">
                <h1 className="text-xl text-ig-text font-light leading-none">
                  {user.user.username}
                </h1>
                {user.user.isVerified && (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    className="text-[#0095f6] fill-current shrink-0 hidden md:block"
                  >
                    <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm-1.177 14.232l-3.536-3.536 1.414-1.414 2.122 2.121 4.596-4.596 1.414 1.414-5.01 5.011z" />
                  </svg>
                )}
              </div>

              {/* Action buttons */}
              {isOwnProfile ? (
                <div className="flex items-center gap-2 mb-4 flex-wrap">
                  <button
                    onClick={() => router.push("/profile/edit")}
                    className="flex-1 sm:flex-none px-4 py-[7px] text-sm font-semibold text-ig-text bg-ig-hover rounded-lg hover:bg-ig-border transition-colors text-center"
                  >
                    {t("editProfile")}
                  </button>
                  <button
                    onClick={() => setArchiveOpen(true)}
                    className="flex-1 sm:flex-none px-4 py-[7px] text-sm font-semibold text-ig-text bg-ig-hover rounded-lg hover:bg-ig-border transition-colors text-center"
                  >
                    {t("viewArchive")}
                  </button>
                  <button
                    onClick={() => setCloseFriendsOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-[7px] text-sm font-semibold text-ig-text bg-ig-hover rounded-lg hover:bg-ig-border transition-colors"
                    title={t("closeFriends")}
                  >
                    <Star size={15} className="text-[#00c853] fill-[#00c853]" />
                    <span className="hidden sm:inline">
                      {t("closeFriends")}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push("/subscription")}
                    className="flex items-center gap-1.5 px-3 py-[7px] text-xs sm:text-sm font-semibold text-[#0064E0] dark:text-[#4599FF] bg-[#E7F3FF] rounded-lg hover:bg-[#D4E8FF] dark:bg-[#0064E0]/15 dark:hover:bg-[#0064E0]/25 transition-colors"
                  >
                    <Crown size={15} className="text-[#0095F6] shrink-0" />
                    <span>{t("managePlan")}</span>
                    {activeSubscription && (
                      <span className="px-1.5 py-0.5 rounded-md bg-ig-surface/80 text-[11px] font-bold text-ig-text">
                        {activeSubscription.isUnlimited
                          ? "∞"
                          : t("postsQuotaRatio", {
                              used: activeSubscription.postsUsed,
                              limit: activeSubscription.postLimit ?? 0,
                            })}
                      </span>
                    )}
                  </button>
                  <button className="p-[7px] text-ig-text hover:bg-ig-hover rounded-lg transition-colors">
                    <Settings size={20} strokeWidth={1.5} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 mb-4 flex-wrap">
                  <button
                    onClick={handleFollowToggle}
                    className={`flex-1 sm:flex-none flex items-center justify-center gap-1.5 px-4 py-[7px] text-sm font-semibold rounded-lg transition-colors ${
                      following
                        ? "bg-ig-hover text-ig-text hover:bg-ig-border"
                        : "bg-[#0095f6] text-white hover:bg-[#1877f2]"
                    }`}
                  >
                    {following ? (
                      <>
                        <UserCheck size={15} /> {t("following")}
                      </>
                    ) : (
                      <>
                        <UserPlus size={15} /> {t("follow")}
                      </>
                    )}
                  </button>
                  <button
                    onClick={handleMessageClick}
                    className="flex-1 sm:flex-none px-4 py-[7px] text-sm font-semibold text-ig-text bg-ig-hover rounded-lg hover:bg-ig-border transition-colors text-center"
                  >
                    {t("message")}
                  </button>
                  <button className="p-[7px] text-ig-text bg-ig-hover rounded-lg hover:bg-ig-border transition-colors">
                    <MoreHorizontal size={20} />
                  </button>
                </div>
              )}

              {/* Stats — desktop only */}
              <div className="hidden md:flex items-center gap-8 mb-4">
                <div className="text-sm text-ig-text">
                  <span className="font-semibold">{posts.length}</span>{" "}
                  {t("posts")}
                </div>
                <button className="text-sm text-ig-text hover:opacity-70">
                  <span className="font-semibold">
                    {formatLikeCount(followerCount)}
                  </span>{" "}
                  {t("followers")}
                </button>
                <button className="text-sm text-ig-text hover:opacity-70">
                  <span className="font-semibold">
                    {formatLikeCount(user.user.followingCount)}
                  </span>{" "}
                  {t("followingCount")}
                </button>
              </div>

              {/* Bio — desktop */}
              <div className="hidden md:block">
                <p className="text-sm font-semibold text-ig-text">
                  {user.user.fullName}
                </p>
                {user.user.bio && (
                  <p className="text-sm text-ig-text whitespace-pre-line mt-0.5">
                    {user.user.bio}
                  </p>
                )}
                {user.user.website && (
                  <a
                    href={
                      user.user.website.startsWith("http")
                        ? user.user.website
                        : `https://${user.user.website}`
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-ig-blue hover:underline mt-0.5 block"
                  >
                    {user.user.website}
                  </a>
                )}
              </div>
            </div>

            {/* Bio — mobile */}
          </div>

          <div className="md:hidden mb-3.5">
            {user.user.fullName && (
              <p className="text-sm font-semibold text-ig-text leading-snug">
                {user.user.fullName}
              </p>
            )}
            {user.user.bio && (
              <p className="text-sm text-ig-text whitespace-pre-line mt-0.5 leading-snug">
                {user.user.bio}
              </p>
            )}
            {user.user.website && (
              <a
                href={
                  user.user.website.startsWith("http")
                    ? user.user.website
                    : `https://${user.user.website}`
                }
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm font-semibold text-ig-blue hover:underline mt-0.5 block"
              >
                {user.user.website}
              </a>
            )}
          </div>

          {/* Action buttons — mobile */}
          <div className="md:hidden mb-5">
            {isOwnProfile ? (
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => router.push("/profile/edit")}
                  className="flex-1 min-w-[110px] px-3 py-[7px] text-xs sm:text-sm font-semibold text-ig-text bg-ig-hover rounded-lg hover:bg-ig-border transition-colors text-center"
                >
                  {t("editProfile")}
                </button>
                <button
                  onClick={() => setArchiveOpen(true)}
                  className="flex-1 min-w-[110px] px-3 py-[7px] text-xs sm:text-sm font-semibold text-ig-text bg-ig-hover rounded-lg hover:bg-ig-border transition-colors text-center"
                >
                  {t("viewArchive")}
                </button>
                <button
                  onClick={() => setCloseFriendsOpen(true)}
                  className="flex items-center justify-center gap-1 px-2.5 py-[7px] text-xs sm:text-sm font-semibold text-ig-text bg-ig-hover rounded-lg hover:bg-ig-border transition-colors shrink-0"
                  title={t("closeFriends")}
                >
                  <Star size={15} className="text-[#00c853] fill-[#00c853]" />
                </button>
                <button
                  type="button"
                  onClick={() => router.push("/subscription")}
                  className="flex items-center gap-1.5 px-2.5 py-[7px] text-xs font-semibold text-[#0064E0] dark:text-[#4599FF] bg-[#E7F3FF] rounded-lg hover:bg-[#D4E8FF] dark:bg-[#0064E0]/15 dark:hover:bg-[#0064E0]/25 transition-colors shrink-0"
                >
                  <Crown size={14} className="text-[#0095F6] shrink-0" />
                  <span>{t("managePlan")}</span>
                </button>
                <button className="p-[7px] text-ig-text bg-ig-hover hover:bg-ig-border rounded-lg transition-colors shrink-0">
                  <Settings size={18} strokeWidth={1.5} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  onClick={handleFollowToggle}
                  className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-[7px] text-sm font-semibold rounded-lg transition-colors ${
                    following
                      ? "bg-ig-hover text-ig-text hover:bg-ig-border"
                      : "bg-[#0095f6] text-white hover:bg-[#1877f2]"
                  }`}
                >
                  {following ? (
                    <>
                      <UserCheck size={15} /> {t("following")}
                    </>
                  ) : (
                    <>
                      <UserPlus size={15} /> {t("follow")}
                    </>
                  )}
                </button>
                <button
                  onClick={handleMessageClick}
                  className="flex-1 px-3 py-[7px] text-sm font-semibold text-ig-text bg-ig-hover rounded-lg hover:bg-ig-border transition-colors text-center"
                >
                  {t("message")}
                </button>
                <button className="p-[7px] text-ig-text bg-ig-hover rounded-lg hover:bg-ig-border transition-colors shrink-0">
                  <MoreHorizontal size={18} />
                </button>
              </div>
            )}
          </div>

          {/* Story Highlights */}
          {(isOwnProfile || highlightGroups.length > 0) && (
            <div className="flex gap-4 overflow-x-auto scrollbar-hide pb-2 mb-5 md:mb-8 -mx-4 px-4">
              {highlightGroups.map((group, idx) => {
                const rawHighlight = highlights.filter(
                  (h) => h.stories?.length > 0,
                )[idx];
                return (
                  <div
                    key={rawHighlight._id}
                    onClick={() => {
                      setHighlightViewerIndex(idx);
                      setHighlightViewerOpen(true);
                    }}
                    className="relative group flex flex-col items-center gap-2 shrink-0 cursor-pointer"
                  >
                    <div className="w-[62px] h-[62px] md:w-16 md:h-16 rounded-full p-[2px] border-2 border-ig-border overflow-hidden">
                      <img
                        src={group.user.profilePic || "/default-avatar.png"}
                        alt={group.user.username}
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                    {isOwnProfile && (
                      <button
                        type="button"
                        onClick={(e) =>
                          handleDeleteHighlight(e, rawHighlight._id)
                        }
                        aria-label={t("deleteHighlight")}
                        className="hidden group-hover:flex absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white items-center justify-center shadow"
                      >
                        <Trash2 size={11} />
                      </button>
                    )}
                    <span className="text-xs text-ig-text truncate w-[62px] text-center">
                      {group.user.username}
                    </span>
                  </div>
                );
              })}

              {isOwnProfile && (
                <button
                  type="button"
                  onClick={() => {
                    setPreselectedStoryId(undefined);
                    setCreateHighlightOpen(true);
                  }}
                  className="flex flex-col items-center gap-2 shrink-0"
                >
                  <div className="w-[62px] h-[62px] md:w-16 md:h-16 rounded-full border-2 border-dashed border-ig-border flex items-center justify-center hover:border-ig-muted transition-colors">
                    <span className="text-2xl text-ig-muted font-light leading-none">
                      +
                    </span>
                  </div>
                  <span className="text-xs text-ig-text">{t("new")}</span>
                </button>
              )}
            </div>
          )}

          {/* Tabs */}
          <div className="border-t border-ig-border -mx-4">
            <div className="flex md:justify-center md:gap-12">
              {tabs.map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`flex-1 md:flex-none flex items-center justify-center gap-1.5 py-2.5 md:py-3 border-t-[1.5px] md:border-t-[1px] -mt-px text-[11px] font-semibold uppercase tracking-widest transition-colors ${
                    activeTab === id
                      ? "border-ig-text text-ig-text"
                      : "border-transparent text-ig-muted hover:text-ig-text"
                  }`}
                >
                  <Icon
                    size={18}
                    className="md:w-[13px] md:h-[13px]"
                    strokeWidth={activeTab === id ? 2.2 : 1.5}
                  />
                  <span className="hidden sm:block">{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Login Activity */}
          {activeTab === "login-activity" && isOwnProfile && (
            <div className="py-6">
              <h2 className="text-lg font-semibold text-ig-text mb-2">
                {t("loginActivity")}
              </h2>

              <p className="text-sm text-ig-muted mb-6">
                {t("reviewLoginAttempts")}
              </p>

              {historyLoading ? (
                <p className="text-center py-10 text-ig-muted">
                  {t("loadingLoginHistory")}
                </p>
              ) : historyError ? (
                <p className="text-center py-10 text-red-500">{historyError}</p>
              ) : loginHistory.length === 0 ? (
                <p className="text-center py-10 text-ig-muted">
                  {t("noLoginActivity")}
                </p>
              ) : (
                <div className="space-y-4">
                  {loginHistory.map((item) => (
                    <div
                      key={item._id}
                      className="flex gap-4 items-start border-b border-ig-border pb-4"
                    >
                      <div className="p-3 rounded-full bg-ig-hover text-ig-text">
                        {item.deviceType === "Mobile" ? (
                          <Smartphone size={22} />
                        ) : item.deviceType === "Laptop" ? (
                          <Laptop size={22} />
                        ) : (
                          <Monitor size={22} />
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between gap-2 flex-wrap">
                          <p className="font-semibold text-sm text-ig-text">
                            {item.browser} · {item.operatingSystem}
                          </p>

                          <span
                            className={`text-xs font-semibold ${
                              item.status === "Success"
                                ? "text-green-500"
                                : "text-red-500"
                            }`}
                          >
                            {item.status === "Success"
                              ? t("success")
                              : t("failed")}
                          </span>
                        </div>

                        <p className="text-sm text-ig-muted mt-1">
                          {t(
                            deviceTypeKeys[item.deviceType] ?? "unknownDevice",
                          )}
                        </p>

                        <p className="text-xs text-ig-muted mt-1">
                          {t("ipAddress")}: {item.ipAddress}
                        </p>

                        {item.failureReason && (
                          <p className="text-xs text-red-500 mt-1">
                            {t("reason")}:{" "}
                            {t(
                              failureReasonKeys[item.failureReason] ??
                                "unknownReason",
                            )}{" "}
                          </p>
                        )}

                        <p className="text-xs text-ig-muted mt-1">
                          {t("loginAt")}:{" "}
                          {new Intl.DateTimeFormat(locale, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          }).format(new Date(item.loginAt))}
                        </p>
                      </div>
                    </div>
                  ))}

                  {historyTotalPages > 1 && (
                    <div className="flex items-center justify-center gap-4 pt-4">
                      <button
                        type="button"
                        disabled={historyPage <= 1 || historyLoading}
                        onClick={() =>
                          setHistoryPage((prev) => Math.max(1, prev - 1))
                        }
                        className="px-4 py-2 text-sm font-semibold rounded-lg bg-ig-hover text-ig-text disabled:opacity-40"
                      >
                        {t("previous")}
                      </button>

                      <span className="text-sm text-ig-muted">
                        {historyPage} / {historyTotalPages}
                      </span>

                      <button
                        type="button"
                        disabled={
                          historyPage >= historyTotalPages || historyLoading
                        }
                        onClick={() =>
                          setHistoryPage((prev) =>
                            Math.min(historyTotalPages, prev + 1),
                          )
                        }
                        className="px-4 py-2 text-sm font-semibold rounded-lg bg-ig-hover text-ig-text disabled:opacity-40"
                      >
                        {t("next")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Post grid */}
          {activeTab === "posts" && (
            <>
              {posts.length === 0 ? (
                <div className="flex flex-col items-center py-20 gap-4">
                  <div className="w-16 h-16 rounded-full border-2 border-ig-text flex items-center justify-center">
                    <svg
                      width="28"
                      height="28"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      className="text-ig-text"
                    >
                      <rect x="2" y="2" width="20" height="20" rx="5" />
                      <circle cx="12" cy="12" r="4" />
                      <circle
                        cx="17.5"
                        cy="6.5"
                        r="1"
                        fill="currentColor"
                        stroke="none"
                      />
                    </svg>
                  </div>
                  <p className="text-2xl font-semibold text-ig-text">
                    {t("noPostsYet")}
                  </p>
                  {isOwnProfile && (
                    <p className="text-sm text-ig-muted">
                      {t("startSharingMoments")}
                    </p>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-[3px] -mx-4 mt-[3px]">
                  {posts.map((post: any) => (
                    <button
                      key={post._id}
                      onClick={() => setSelectedPost(post)}
                      className="relative aspect-square overflow-hidden group bg-ig-hover"
                    >
                      <img
                        src={post.media?.[0]?.url || "/default-post.png"}
                        alt={t("post")}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-6">
                        <div className="flex items-center gap-1.5 text-white font-semibold">
                          <Heart size={20} className="fill-white text-white" />
                          <span className="text-sm">
                            {formatLikeCount(post.likes.length)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-white font-semibold">
                          <MessageCircle
                            size={20}
                            className="fill-white text-white"
                          />
                          <span className="text-sm">
                            {post.comments?.length}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {/* Empty states */}
          {(activeTab === "reels" ||
            activeTab === "saved" ||
            activeTab === "tagged") && (
            <div className="flex flex-col items-center py-20 gap-3">
              <div className="w-16 h-16 rounded-full border-2 border-ig-text flex items-center justify-center">
                {activeTab === "reels" && (
                  <Film size={28} strokeWidth={1.5} className="text-ig-text" />
                )}
                {activeTab === "saved" && (
                  <Bookmark
                    size={28}
                    strokeWidth={1.5}
                    className="text-ig-text"
                  />
                )}
                {activeTab === "tagged" && (
                  <Tag size={28} strokeWidth={1.5} className="text-ig-text" />
                )}
              </div>
              <p className="text-2xl font-semibold text-ig-text">
                {activeTab === "reels" && t("noReelsYet")}
                {activeTab === "saved" && t("save")}
                {activeTab === "tagged" && t("photosOfYou")}
              </p>
              <p className="text-sm text-ig-muted text-center max-w-[220px]">
                {activeTab === "reels" && t("reelsWillAppearHere")}
                {activeTab === "saved" && t("savePhotosAndVideos")}
                {activeTab === "tagged" && t("taggedWillAppearHere")}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Story Archive, Highlight Creator, Close Friends, & Highlight Player */}
      {archiveOpen && (
        <StoryArchiveModal
          socket={socket}
          onClose={() => setArchiveOpen(false)}
          onOpenCreateHighlight={(storyId) => {
            setPreselectedStoryId(storyId);
            setCreateHighlightOpen(true);
          }}
        />
      )}

      {createHighlightOpen && (
        <CreateHighlightModal
          initialSelectedStoryId={preselectedStoryId}
          onClose={() => setCreateHighlightOpen(false)}
          onCreated={() => void fetchHighlights()}
        />
      )}

      {closeFriendsOpen && (
        <CloseFriendsModal
          currentUserId={user.user._id}
          onClose={() => setCloseFriendsOpen(false)}
        />
      )}

      {highlightViewerOpen && highlightGroups.length > 0 && (
        <StoryViewer
          groups={highlightGroups}
          initialGroupIndex={highlightViewerIndex}
          socket={socket}
          onClose={() => setHighlightViewerOpen(false)}
          onStoryDeleted={() => void fetchHighlights()}
        />
      )}

      {profileStoryOpen && profileStoryGroup && (
        <StoryViewer
          groups={[profileStoryGroup]}
          initialGroupIndex={0}
          socket={socket}
          onClose={() => {
            setProfileStoryOpen(false);
            void fetchStoryStatus();
          }}
          onStoryDeleted={() => {
            setProfileStoryOpen(false);
            void fetchStoryStatus();
          }}
        />
      )}
    </div>
  );
};

export default ProfileView;
