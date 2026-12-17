"use client";

import {
  ChevronLeft,
  ChevronRight,
  Heart,
  MoreHorizontal,
  Send,
  X,
  Eye,
  BarChart2,
  Trash2,
} from "lucide-react";
import { useTheme } from "@/lib/theme-context";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import axiosInstance from "@/lib/axios";
import useAuthStore from "@/store/authStore";
import { StoryGroup, FlattenedSlide } from "./Stories";
import StoryAnalyticsModal from "./StoryAnalyticsModal";

const DEFAULT_IMAGE_DURATION = 5000;
const QUICK_EMOJIS = ["😂", "😮", "😍", "😢", "👏", "🔥"];

interface StoryViewerProps {
  groups: StoryGroup[];
  initialGroupIndex: number;
  initialSlideIndex?: number;
  viewedSlideSet?: Set<string>;
  onSlideViewed?: (storyId: string, mediaId: string) => void;
  onClose: () => void;
  onStoryDeleted?: () => void;
  socket?: any;
}

const StoryViewer = ({
  groups,
  initialGroupIndex,
  initialSlideIndex = 0,
  viewedSlideSet,
  onSlideViewed,
  onClose,
  onStoryDeleted,
  socket,
}: StoryViewerProps) => {
  const t = useTranslations("Common");
  const { theme } = useTheme();
  const currentUser = useAuthStore((state: any) => state.user);

  const [groupIndex, setGroupIndex] = useState(initialGroupIndex);
  const [slideIndex, setSlideIndex] = useState(initialSlideIndex);
  const [paused, setPaused] = useState(false);
  const [liked, setLiked] = useState(false);
  const [selectedEmoji, setSelectedEmoji] = useState<string | null>(null);
  const [inputFocused, setInputFocused] = useState(false);
  const [reply, setReply] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [sendingReaction, setSendingReaction] = useState(false);
  const [reactionError, setReactionError] = useState(false);
  const [mediaProgress, setMediaProgress] = useState(0);

  // Owner sheets & modals
  const [viewersOpen, setViewersOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [viewers, setViewers] = useState<any[]>([]);
  const [viewersCount, setViewersCount] = useState(0);
  const [loadingViewers, setLoadingViewers] = useState(false);
  const [deletingStory, setDeletingStory] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isHoldingRef = useRef(false);
  const recordedProgressRef = useRef<Map<string, number>>(new Map());
  const reactionInFlightRef = useRef(false);
  const mediaStartedAtRef = useRef<number>(Date.now());
  const imageElapsedRef = useRef(0);

  const currentGroup = groups[groupIndex];
  const currentSlide: FlattenedSlide | undefined =
    currentGroup?.slides?.[slideIndex];

  const isOwnStory =
    String(currentGroup?.user?._id) === String(currentUser?._id);

  const totalSlides = currentGroup?.slides?.length || 1;
  const anyOverlayOpen = viewersOpen || menuOpen || analyticsOpen;

  const getWatchDuration = () => {
    if (!mediaStartedAtRef.current) return 0;
    return Math.max(
      0,
      Math.floor((Date.now() - mediaStartedAtRef.current) / 1000),
    );
  };

  const getCurrentCompletion = useCallback(() => {
    if (!currentSlide) return 0;
    return Math.min(100, Math.max(0, Math.round(mediaProgress)));
  }, [currentSlide, mediaProgress]);

  // Helper to jump to the first unwatched slide when switching user groups
  const getStartingSlideForGroup = useCallback(
    (targetGroup?: StoryGroup) => {
      if (!targetGroup || !viewedSlideSet) return 0;
      const idx = targetGroup.slides.findIndex(
        (s) => !viewedSlideSet.has(`${s.storyId}:${s.mediaId}`),
      );
      return idx !== -1 ? idx : 0;
    },
    [viewedSlideSet],
  );

  // Record view per (storyId:mediaId) and allow updating if completionPercentage increases
  const recordView = useCallback(
    async (
      slide: FlattenedSlide,
      completionPercentage: number,
      watchDuration: number,
    ) => {
      if (!slide?.storyId || !slide?.mediaId) return;

      const clampedCompletion = Math.min(
        100,
        Math.max(0, Math.round(completionPercentage)),
      );
      const viewKey = `${slide.storyId}:${slide.mediaId}`;
      const prevMax = recordedProgressRef.current.get(viewKey) ?? -1;

      if (clampedCompletion <= prevMax) return;

      recordedProgressRef.current.set(viewKey, clampedCompletion);

      try {
        await axiosInstance.post(`/stories/${slide.storyId}/view`, {
          mediaId: slide.mediaId,
          completionPercentage: clampedCompletion,
          watchDuration: Math.max(0, watchDuration),
        });

        onSlideViewed?.(slide.storyId, slide.mediaId);
      } catch (error) {
        recordedProgressRef.current.set(viewKey, prevMax);
        console.error("Record story view error:", error);
      }
    },
    [onSlideViewed],
  );

  // Mark owner's own slide as viewed locally so their ring updates too
  useEffect(() => {
    if (isOwnStory && currentSlide?.storyId && currentSlide?.mediaId) {
      onSlideViewed?.(currentSlide.storyId, currentSlide.mediaId);
    }
  }, [isOwnStory, currentSlide?.storyId, currentSlide?.mediaId, onSlideViewed]);

  // Reset timers when slide changes
  useEffect(() => {
    mediaStartedAtRef.current = Date.now();
    imageElapsedRef.current = 0;
    setMediaProgress(0);
    setLiked(false);
    setSelectedEmoji(null);
    setReactionError(false);
  }, [groupIndex, slideIndex]);

  // Sync actual HTML5 <video> element with paused state
  useEffect(() => {
    const video = videoRef.current;
    if (!video || currentSlide?.type !== "video") return;

    if (paused || anyOverlayOpen) {
      video.pause();
    } else {
      video.play().catch(() => {});
    }
  }, [paused, anyOverlayOpen, currentSlide]);

  // Fetch viewers for the active slide (Owner only)
  useEffect(() => {
    if (!isOwnStory || !currentSlide?.storyId || !currentSlide?.mediaId) {
      setViewers([]);
      setViewersCount(0);
      return;
    }

    const fetchViewers = async () => {
      try {
        setLoadingViewers(true);
        const response = await axiosInstance.get(
          `/stories/${currentSlide.storyId}/viewers`,
          {
            params: { mediaId: currentSlide.mediaId },
          },
        );
        setViewers(response.data.viewers || []);
        setViewersCount(response.data.count || 0);
      } catch (error) {
        console.error("Fetch story viewers error:", error);
        setViewers([]);
        setViewersCount(0);
      } finally {
        setLoadingViewers(false);
      }
    };

    void fetchViewers();
  }, [isOwnStory, currentSlide?.storyId, currentSlide?.mediaId]);

  // Real-time Socket listener for live view & reaction count updates
  useEffect(() => {
    if (!socket || !isOwnStory || !currentSlide) return;

    const handleViewUpdated = (payload: any) => {
      if (
        String(payload.storyId) === String(currentSlide.storyId) &&
        String(payload.mediaId) === String(currentSlide.mediaId)
      ) {
        if (payload.isNewViewer) {
          setViewersCount((prev) => prev + 1);
        }
        if (viewersOpen) {
          axiosInstance
            .get(`/stories/${currentSlide.storyId}/viewers`, {
              params: { mediaId: currentSlide.mediaId },
            })
            .then((res) => {
              setViewers(res.data.viewers || []);
              setViewersCount(res.data.count || 0);
            })
            .catch(() => {});
        }
      }
    };

    socket.on("story-view-updated", handleViewUpdated);
    return () => {
      socket.off("story-view-updated", handleViewUpdated);
    };
  }, [socket, isOwnStory, currentSlide, viewersOpen]);

  const recordCurrentSlide = useCallback(
    (completionPercentage: number) => {
      if (!currentSlide || isOwnStory) return;
      void recordView(currentSlide, completionPercentage, getWatchDuration());
    },
    [currentSlide, isOwnStory, recordView],
  );

  const goNext = useCallback(
    (completed = false) => {
      if (!currentGroup || !currentSlide) return;

      recordCurrentSlide(completed ? 100 : getCurrentCompletion());

      if (slideIndex < totalSlides - 1) {
        setSlideIndex((idx) => idx + 1);
        return;
      }

      if (groupIndex < groups.length - 1) {
        const nextGroup = groups[groupIndex + 1];
        setGroupIndex((idx) => idx + 1);
        setSlideIndex(getStartingSlideForGroup(nextGroup));
        return;
      }

      onClose();
    },
    [
      currentGroup,
      currentSlide,
      slideIndex,
      totalSlides,
      groupIndex,
      groups,
      recordCurrentSlide,
      getCurrentCompletion,
      getStartingSlideForGroup,
      onClose,
    ],
  );

  const goPrev = useCallback(() => {
    if (!currentGroup || !currentSlide) return;

    // If on the very first slide of the very first group, do nothing
    if (slideIndex === 0 && groupIndex === 0) {
      return;
    }

    recordCurrentSlide(getCurrentCompletion());

    if (slideIndex > 0) {
      setSlideIndex((idx) => idx - 1);
      return;
    }

    if (groupIndex > 0) {
      const previousGroup = groups[groupIndex - 1];
      setGroupIndex((idx) => idx - 1);
      setSlideIndex(Math.max(0, previousGroup.slides.length - 1));
    }
  }, [
    currentGroup,
    currentSlide,
    slideIndex,
    groupIndex,
    groups,
    recordCurrentSlide,
    getCurrentCompletion,
  ]);

  const handleClose = useCallback(() => {
    recordCurrentSlide(getCurrentCompletion());
    onClose();
  }, [recordCurrentSlide, getCurrentCompletion, onClose]);

  const goToGroup = (index: number) => {
    if (currentSlide) {
      recordCurrentSlide(getCurrentCompletion());
    }
    setGroupIndex(index);
    setSlideIndex(getStartingSlideForGroup(groups[index]));
  };

  // Auto-advance images
  useEffect(() => {
    if (
      !currentSlide ||
      currentSlide.type === "video" ||
      paused ||
      anyOverlayOpen
    ) {
      return;
    }

    const durationMs =
      (currentSlide.duration || 5) * 1000 || DEFAULT_IMAGE_DURATION;

    const interval = setInterval(() => {
      imageElapsedRef.current = Math.min(
        durationMs,
        imageElapsedRef.current + 50,
      );

      const progress = (imageElapsedRef.current / durationMs) * 100;
      setMediaProgress(progress);

      if (imageElapsedRef.current >= durationMs) {
        clearInterval(interval);
        goNext(true);
      }
    }, 50);

    return () => clearInterval(interval);
  }, [currentSlide, paused, anyOverlayOpen, goNext]);

  // Keyboard navigation
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (anyOverlayOpen) return;
      if (event.key === "Escape") handleClose();
      if (event.key === "ArrowRight") goNext();
      if (event.key === "ArrowLeft") goPrev();
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [anyOverlayOpen, handleClose, goNext, goPrev]);

  // Lock body scrolling
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    isHoldingRef.current = false;
    holdTimerRef.current = setTimeout(() => {
      isHoldingRef.current = true;
      setPaused(true);
    }, 250);
  };

  const handlePointerUp = (e: React.PointerEvent, side: "left" | "right") => {
    if (e.button !== 0) return;
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }

    if (isHoldingRef.current) {
      isHoldingRef.current = false;
      setPaused(false);
      return;
    }

    if (side === "left") goPrev();
    else goNext();
  };

  const handleReaction = async (emoji: string) => {
    if (!currentSlide || reactionInFlightRef.current) return;

    try {
      reactionInFlightRef.current = true;
      setSendingReaction(true);
      setReactionError(false);
      const response = await axiosInstance.post(
        `/stories/${currentSlide.storyId}/interact`,
        {
          mediaId: currentSlide.mediaId,
          type: "reaction",
          reaction: emoji,
        },
      );
      if (
        response.status >= 200 &&
        response.status < 300 &&
        response.data?.interaction
      ) {
        setSelectedEmoji(emoji);
        if (emoji === "❤️") setLiked(true);
      }
    } catch (error) {
      setReactionError(true);
      console.error("Story reaction error:", error);
    } finally {
      reactionInFlightRef.current = false;
      setSendingReaction(false);
    }
  };

  const handleReply = async () => {
    if (!reply.trim() || !currentSlide || sendingReply) return;

    try {
      setSendingReply(true);

      await axiosInstance.post(`/stories/${currentSlide.storyId}/interact`, {
        mediaId: currentSlide.mediaId,
        type: "reply",
        message: reply.trim(),
      });

      setReply("");
      setInputFocused(false);
      setPaused(false);
    } catch (error) {
      console.error("Story reply error:", error);
    } finally {
      setSendingReply(false);
    }
  };

  const handleDeleteStory = async () => {
    if (!currentSlide || deletingStory) return;

    try {
      setDeletingStory(true);
      await axiosInstance.delete(
        `/stories/${currentSlide.storyId}/media/${currentSlide.mediaId}`,
      );
      onStoryDeleted?.();
      onClose();
    } catch (error) {
      console.error("Delete story error:", error);
    } finally {
      setDeletingStory(false);
    }
  };

  if (!currentGroup || !currentSlide) {
    return null;
  }

  const createdAt = new Date(currentSlide.createdAt);
  const hoursAgo = Math.max(
    0,
    Math.floor((Date.now() - createdAt.getTime()) / 3600000),
  );

  return (
    <div className="fixed inset-0 z-[200] bg-black flex items-center justify-center">
      {/* Desktop group navigation */}
      <div className="hidden md:flex items-center gap-2 absolute left-1/2 -translate-x-1/2 w-full max-w-[800px] px-4 justify-between pointer-events-none">
        {groupIndex > 0 && (
          <button
            onClick={() => goToGroup(groupIndex - 1)}
            className="pointer-events-auto bg-white/90 hover:bg-white rounded-full p-2 shadow-lg"
          >
            <ChevronLeft size={22} className="text-ig-text" />
          </button>
        )}

        {groupIndex < groups.length - 1 && (
          <button
            onClick={() => goToGroup(groupIndex + 1)}
            className="pointer-events-auto bg-white/90 hover:bg-white rounded-full p-2 shadow-lg ml-auto"
          >
            <ChevronRight size={22} className="text-ig-text" />
          </button>
        )}
      </div>

      <div
        className="relative w-full max-w-[400px] bg-black overflow-hidden"
        style={{ height: "100dvh" }}
      >
        {/* Story image or video */}
        {currentSlide.type === "video" ? (
          <video
            ref={videoRef}
            key={currentSlide.mediaId}
            src={currentSlide.url}
            autoPlay
            playsInline
            className="absolute inset-0 w-full h-full object-cover"
            onEnded={() => goNext(true)}
            onTimeUpdate={(event) => {
              const video = event.currentTarget;
              if (video.duration) {
                setMediaProgress((video.currentTime / video.duration) * 100);
              }
            }}
          />
        ) : (
          <img
            key={currentSlide.mediaId}
            src={currentSlide.url}
            alt={t("story")}
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}

        {/* Dark gradients */}
        <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/60 pointer-events-none" />

        {/* Continuous Progress Bars across all slides of this user */}
        <div className="absolute top-3 left-3 right-3 flex gap-1 z-10 pointer-events-none">
          {currentGroup.slides.map((slide: FlattenedSlide, index: number) => (
            <div
              key={slide.mediaId}
              className="flex-1 h-[2px] bg-white/40 rounded-full overflow-hidden"
            >
              <div
                className="h-full bg-white rounded-full"
                style={{
                  width:
                    index < slideIndex
                      ? "100%"
                      : index === slideIndex
                        ? `${mediaProgress}%`
                        : "0%",
                  transition: "none",
                }}
              />
            </div>
          ))}
        </div>

        {/* Story owner information */}
        <div className="absolute top-7 left-3 right-3 flex items-center justify-between z-10">
          <div className="flex items-center gap-2">
            <Link
              href={`/profile/${currentGroup.user.username}`}
              onClick={(event) => event.stopPropagation()}
              className="w-8 h-8 rounded-full overflow-hidden border-2 border-white shrink-0"
              aria-label={t("viewProfile", {
                username: currentGroup.user.username,
              })}
            >
              <img
                src={currentGroup.user.profilePic || "/default-avatar.png"}
                alt=""
                className="w-full h-full object-cover"
              />
            </Link>

            <span className="text-white text-sm font-semibold drop-shadow">
              {currentGroup.user.username}
            </span>

            <span className="text-white/60 text-xs">
              {t("hoursAgoShort", { hours: hoursAgo })}
            </span>

            {currentSlide.privacy === "closeFriends" && (
              <span className="bg-[#00c853] text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                {t("closeFriends")}
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            {isOwnStory && (
              <button
                onClick={() => {
                  setPaused(true);
                  setMenuOpen(true);
                }}
                aria-label={t("storyOptions")}
                className="text-white hover:opacity-70"
              >
                <MoreHorizontal size={20} />
              </button>
            )}

            <button
              onClick={handleClose}
              aria-label={t("close")}
              className="text-white hover:opacity-70"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Tap navigation areas */}
        <div
          className="absolute inset-0 z-[15] flex touch-none"
          style={{ top: 60, bottom: 90 }}
        >
          <div
            className="w-1/3 h-full cursor-pointer select-none"
            onPointerDown={handlePointerDown}
            onPointerUp={(e) => handlePointerUp(e, "left")}
            onPointerCancel={() => {
              if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
              isHoldingRef.current = false;
              setPaused(false);
            }}
          />

          <div
            className="flex-1 h-full cursor-pointer select-none"
            onPointerDown={handlePointerDown}
            onPointerUp={(e) => handlePointerUp(e, "right")}
            onPointerCancel={() => {
              if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
              isHoldingRef.current = false;
              setPaused(false);
            }}
          />
        </div>

        {/* Pause indicator */}
        {paused && !anyOverlayOpen && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="flex gap-2">
              <div className="w-1.5 h-8 bg-white rounded-full" />
              <div className="w-1.5 h-8 bg-white rounded-full" />
            </div>
          </div>
        )}

        {/* Owner Quick Actions Menu */}
        {isOwnStory && menuOpen && (
          <div className="absolute inset-0 z-30 bg-black/60 flex items-end">
            <div className="w-full bg-ig-surface border-t border-ig-border rounded-t-2xl p-4 space-y-2 shadow-xl">
              <button
                onClick={() => {
                  setMenuOpen(false);
                  setAnalyticsOpen(true);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 text-ig-text text-sm font-medium rounded-xl hover:bg-ig-hover transition-colors"
              >
                <BarChart2 size={18} />
                {t("viewStoryAnalytics")}
              </button>

              <button
                onClick={handleDeleteStory}
                disabled={deletingStory}
                className="w-full flex items-center gap-3 px-4 py-3 text-red-500 text-sm font-medium rounded-xl hover:bg-ig-hover transition-colors"
              >
                <Trash2 size={18} />
                {deletingStory ? t("deleting") : t("deleteStory")}
              </button>

              <button
                onClick={() => {
                  setMenuOpen(false);
                  setPaused(false);
                }}
                className="w-full py-3 text-ig-muted hover:text-ig-text text-sm font-medium text-center border-t border-ig-border mt-2 transition-colors"
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        )}

        {/* Story viewers sheet (Paused while open!) */}
        {isOwnStory && viewersOpen && (
          <div className="absolute inset-0 z-30 bg-black/50 flex items-end">
            <div className="w-full h-[72%] bg-ig-surface border-t border-ig-border rounded-t-2xl flex flex-col overflow-hidden shadow-2xl">
              <div className="flex items-center justify-between p-4 border-b border-ig-border">
                <div className="flex items-center gap-2">
                  <Eye size={18} className="text-ig-text" />
                  <h3 className="text-ig-text font-semibold text-sm">
                    {t("viewersCount", { count: viewersCount })}
                  </h3>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    onClick={() => {
                      setViewersOpen(false);
                      setAnalyticsOpen(true);
                    }}
                    className="flex items-center gap-1.5 bg-[#0095f6] hover:bg-[#1877f2] text-white text-xs font-semibold px-3 py-1.5 rounded-lg"
                  >
                    <BarChart2 size={14} />
                    {t("analytics")}
                  </button>

                  <button
                    onClick={() => {
                      setViewersOpen(false);
                      setPaused(false);
                    }}
                    className="text-ig-text hover:opacity-70"
                    aria-label={t("closeViewers")}
                  >
                    <X size={22} />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                {loadingViewers ? (
                  <p className="text-ig-muted text-sm text-center py-8">
                    {t("loadingViewers")}
                  </p>
                ) : viewers.length === 0 ? (
                  <p className="text-ig-muted text-sm text-center mt-8">
                    {t("noViewersOnSlideYet")}
                  </p>
                ) : (
                  <div className="space-y-4">
                    {viewers.map((item) => {
                      const viewer = item.viewer;
                      if (!viewer) return null;

                      return (
                        <div
                          key={viewer._id}
                          className="flex items-center justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={
                                viewer.profilePicture || "/default-avatar.png"
                              }
                              alt={viewer.username}
                              className="w-10 h-10 rounded-full object-cover border border-ig-border"
                            />

                            <div className="min-w-0">
                              <p className="text-ig-text text-sm font-semibold">
                                {viewer.username}
                              </p>
                              {viewer.fullName && (
                                <p className="text-ig-muted text-xs">
                                  {viewer.fullName}
                                </p>
                              )}
                            </div>
                          </div>

                          {item.completed && (
                            <span className="text-[11px] text-emerald-500 font-medium">
                              {t("watched100Percent")}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
        {/* Full Story Analytics Modal */}
        {isOwnStory && analyticsOpen && (
          <StoryAnalyticsModal
            storyId={currentSlide.storyId}
            initialMediaId={currentSlide.mediaId}
            socket={socket}
            onClose={() => {
              setAnalyticsOpen(false);
              setPaused(false);
            }}
          />
        )}

        {/* Bottom Controls: Owner Viewers Bar vs Viewer Reactions & Reply */}
        {isOwnStory ? (
          <div className="absolute bottom-5 left-3 right-3 flex items-center justify-between z-20">
            <button
              onClick={() => {
                setPaused(true);
                setViewersOpen(true);
              }}
              className="flex items-center gap-2 text-white hover:opacity-80"
            >
              <Eye size={22} />
              <span className="text-sm font-semibold">{viewersCount}</span>
            </button>

            <button
              onClick={() => {
                setPaused(true);
                setAnalyticsOpen(true);
              }}
              className="flex items-center gap-1.5 bg-white/15 hover:bg-white/25 backdrop-blur-sm text-white text-xs font-semibold px-3 py-1.5 rounded-full"
            >
              <BarChart2 size={14} />
              {t("insights")}
            </button>
          </div>
        ) : (
          <div className="absolute bottom-4 left-3 right-3 z-20 space-y-2">
            {/* Quick Emoji Reaction Strip when reply input is focused */}
            {inputFocused && (
              <div className="flex items-center justify-around bg-black/75 backdrop-blur-md rounded-full py-2 px-3 border border-white/15">
                {QUICK_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    disabled={sendingReaction}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      void handleReaction(emoji);
                    }}
                    className={`text-2xl hover:scale-125 transition-transform disabled:opacity-50 ${
                      selectedEmoji === emoji ? "scale-125" : ""
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
            {(sendingReaction || reactionError) && (
              <p
                role="status"
                className={`text-center text-xs ${reactionError ? "text-red-300" : "text-white/80"}`}
              >
                {reactionError ? t("couldntSendReaction") : t("sendingReaction")}
              </p>
            )}

            <div className="flex items-center gap-3">
              <input
                type="text"
                value={reply}
                onChange={(event) => setReply(event.target.value)}
                placeholder={t("storyReply", {
                  username: currentGroup.user.username,
                })}
                className="flex-1 min-w-0 bg-transparent border border-white/50 rounded-full px-4 py-2 text-white text-sm placeholder:text-white/60 focus:outline-none focus:border-white"
                onFocus={() => {
                  setInputFocused(true);
                  setPaused(true);
                }}
                onBlur={() => {
                  setInputFocused(false);
                  if (!reply) setPaused(false);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void handleReply();
                  }
                }}
              />

              <button
                onClick={() => void handleReaction("❤️")}
                disabled={sendingReaction}
                className="hover:scale-110 transition-transform active:scale-95"
                aria-label={t("reactToStory")}
              >
                <Heart
                  size={26}
                  strokeWidth={1.5}
                  className={
                    sendingReaction
                      ? "animate-pulse text-white"
                      : liked
                        ? "fill-[#ed4956] text-[#ed4956]"
                        : "text-white"
                  }
                />
              </button>

              <button
                onClick={() => void handleReply()}
                disabled={!reply.trim() || sendingReply}
                className="text-white hover:opacity-70 disabled:opacity-40"
                aria-label={t("sendReply")}
              >
                <Send size={24} strokeWidth={1.5} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default StoryViewer;
