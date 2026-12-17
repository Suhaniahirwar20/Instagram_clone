"use client";

import { useState, useEffect, useCallback } from "react";
import {
  X,
  Eye,
  Users,
  CheckCircle2,
  MessageCircle,
  Clock,
  Layers,
} from "lucide-react";
import { useTranslations } from "next-intl";
import axiosInstance from "@/lib/axios";

interface StoryAnalyticsModalProps {
  storyId: string;
  initialMediaId?: string;
  onClose: () => void;
  socket?: any;
}

interface SlideSummary {
  mediaId: string;
  url: string;
  type: "image" | "video";
  analytics: {
    totalViews: number;
    uniqueViewers: number;
    completedViews: number;
    completionRate: number;
    reactions: { reaction: string; count: number }[];
    replyCount: number;
  };
}

export default function StoryAnalyticsModal({
  storyId,
  initialMediaId,
  onClose,
  socket,
}: StoryAnalyticsModalProps) {
  const t = useTranslations("Common");

  // null = Overall Story Analytics; string = Specific Slide mediaId
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(
    initialMediaId || null,
  );
  const [activeTab, setActiveTab] = useState<"viewers" | "replies">("viewers");

  const [overallAnalytics, setOverallAnalytics] = useState<any>(null);
  const [slides, setSlides] = useState<SlideSummary[]>([]);
  const [timeline, setTimeline] = useState<
    { hour: string; uniqueViewers: number; totalViews: number }[]
  >([]);
  const [viewers, setViewers] = useState<any[]>([]);
  const [replies, setReplies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchAllAnalytics = useCallback(async () => {
    try {
      const params = selectedMediaId ? { mediaId: selectedMediaId } : {};

      const [analyticsRes, timelineRes, viewersRes, repliesRes] =
        await Promise.all([
          axiosInstance.get(`/stories/${storyId}/analytics`, { params }),
          axiosInstance.get(`/stories/${storyId}/timeline`, { params }),
          axiosInstance.get(`/stories/${storyId}/viewers`, {
            params: { ...params, limit: 50 },
          }),
          axiosInstance.get(`/stories/${storyId}/replies`, {
            params: { ...params, limit: 50 },
          }),
        ]);

      if (!selectedMediaId) {
        setOverallAnalytics(analyticsRes.data.analytics);
        setSlides(analyticsRes.data.slides || []);
      } else {
        setOverallAnalytics(analyticsRes.data.analytics);
        // Also fetch full slide thumbnails if opened directly on a slide
        if (slides.length === 0) {
          const fullRes = await axiosInstance.get(
            `/stories/${storyId}/analytics`,
          );
          setSlides(fullRes.data.slides || []);
        }
      }

      setTimeline(timelineRes.data.timeline || []);
      setViewers(viewersRes.data.viewers || []);
      setReplies(repliesRes.data.replies || []);
    } catch (error) {
      console.error("Fetch story analytics error:", error);
    } finally {
      setLoading(false);
    }
  }, [storyId, selectedMediaId, slides.length]);

  useEffect(() => {
    setLoading(true);
    void fetchAllAnalytics();
  }, [fetchAllAnalytics]);

  // Real-time refresh when viewers watch, react, or reply
  useEffect(() => {
    if (!socket) return;

    const handleRealtimeEvent = (payload: any) => {
      if (String(payload?.storyId) === String(storyId)) {
        void fetchAllAnalytics();
      }
    };

    socket.on("story-view-updated", handleRealtimeEvent);
    socket.on("story-reaction-updated", handleRealtimeEvent);
    socket.on("story-reply-updated", handleRealtimeEvent);

    return () => {
      socket.off("story-view-updated", handleRealtimeEvent);
      socket.off("story-reaction-updated", handleRealtimeEvent);
      socket.off("story-reply-updated", handleRealtimeEvent);
    };
  }, [socket, storyId, fetchAllAnalytics]);

  const maxTimelineViews = Math.max(
    1,
    ...timeline.map((item) => item.totalViews || 0),
  );

  return (
    <div className="fixed inset-0 z-[220] bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-[520px] bg-ig-surface border border-ig-border rounded-2xl overflow-hidden flex flex-col max-h-[92dvh] text-ig-text">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-ig-border">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold text-base">{t("storyInsights")}</h2>
            <span className="flex items-center gap-1 text-[11px] bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded-full font-medium">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {t("live")}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-ig-muted hover:text-ig-text"
            aria-label={t("closeInsights")}
          >
            <X size={22} />
          </button>
        </div>

        {/* Slide Selector Strip (Overall Story vs Individual Slides) */}
        {slides.length > 0 && (
          <div className="flex items-center gap-2.5 px-4 py-3 bg-ig-bg border-b border-ig-border overflow-x-auto">
            <button
              type="button"
              onClick={() => setSelectedMediaId(null)}
              className={`flex flex-col items-center justify-center w-14 h-20 rounded-xl border-2 shrink-0 transition-all ${
                selectedMediaId === null
                  ? "border-[#0095f6] bg-[#0095f6]/15"
                  : "border-ig-border text-ig-muted opacity-75 hover:opacity-100"
              }`}
            >
              <Layers size={18} className="mb-1" />
              <span className="text-[10px] font-semibold">
                {t("allSlidesCount", { count: slides.length })}
              </span>
            </button>
            {slides.map((slide, idx) => {
              const isSelected = selectedMediaId === slide.mediaId;

              return (
                <button
                  key={slide.mediaId}
                  type="button"
                  onClick={() => setSelectedMediaId(slide.mediaId)}
                  className={`relative w-14 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all ${
                    isSelected
                      ? "border-[#0095f6] scale-105"
                      : "border-ig-border opacity-75 hover:opacity-100"
                  }`}
                >
                  {slide.type === "video" ? (
                    <video
                      src={slide.url}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <img
                      src={slide.url}
                      alt={t("slideNumber", { number: idx + 1 })}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute bottom-1 inset-x-1 bg-black/70 text-[10px] font-semibold text-center rounded">
                    #{idx + 1} · {slide.analytics.uniqueViewers}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {loading && !overallAnalytics ? (
            <div className="py-16 text-center text-ig-muted text-sm">
              {t("loadingAnalytics")}
            </div>
          ) : (
            <>
              {/* 4 KPI Cards */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-ig-hover border border-ig-border rounded-xl p-3.5">
                  <div className="flex items-center gap-2 text-ig-muted text-xs mb-1">
                    <Eye size={14} />
                    <span>{t("totalViews")}</span>
                  </div>
                  <p className="text-2xl font-bold">
                    {overallAnalytics?.totalViews ?? 0}
                  </p>
                </div>

                <div className="bg-ig-hover border border-ig-border rounded-xl p-3.5">
                  <div className="flex items-center gap-2 text-ig-muted text-xs mb-1">
                    <Users size={14} />
                    <span>{t("uniqueViewers")}</span>
                  </div>
                  <p className="text-2xl font-bold">
                    {overallAnalytics?.uniqueViewers ?? 0}
                  </p>
                </div>

                <div className="bg-ig-hover border border-ig-border rounded-xl p-3.5">
                  <div className="flex items-center gap-2 text-ig-muted text-xs mb-1">
                    <CheckCircle2 size={14} className="text-emerald-400" />
                    <span>{t("completionRate")}</span>
                  </div>
                  <p className="text-2xl font-bold">
                    {overallAnalytics?.completionRate ?? 0}%
                  </p>
                </div>

                <div className="bg-ig-hover border border-ig-border rounded-xl p-3.5">
                  <div className="flex items-center gap-2 text-ig-muted text-xs mb-1">
                    <MessageCircle size={14} className="text-blue-400" />
                    <span>{t("replies")}</span>
                  </div>
                  <p className="text-2xl font-bold">
                    {overallAnalytics?.replyCount ?? 0}
                  </p>
                </div>
              </div>

              {/* Reactions Breakdown */}
              {overallAnalytics?.reactions?.length > 0 && (
                <div className="bg-ig-hover border border-ig-border rounded-xl p-3.5">
                  <p className="text-xs font-semibold text-ig-muted mb-2.5">
                    {t("reactionsBreakdown")}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {overallAnalytics.reactions.map((item: any) => (
                      <div
                        key={item.reaction}
                        className="flex items-center gap-1.5 bg-ig-surface border border-ig-border px-3 py-1.5 rounded-full text-sm"
                      >
                        <span>{item.reaction}</span>
                        <span className="font-semibold text-xs">
                          {item.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Hourly View Timeline Chart */}
              <div className="bg-ig-hover border border-ig-border rounded-xl p-3.5">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-ig-muted">
                    <Clock size={14} />
                    <span>{t("viewTimelineHourly")}</span>
                  </div>
                  <span className="text-[11px] text-ig-muted">
                    {t("activeHoursCount", { count: timeline.length })}
                  </span>
                </div>

                {timeline.length === 0 ? (
                  <p className="text-xs text-ig-muted text-center py-6">
                    {t("noTimelineDataYet")}
                  </p>
                ) : (
                  <div className="flex items-end gap-2 h-28 pt-4">
                    {timeline.map((bucket) => {
                      const heightPct = Math.max(
                        12,
                        Math.round(
                          (bucket.totalViews / maxTimelineViews) * 100,
                        ),
                      );
                      const hourLabel =
                        bucket.hour.split(" ")[1] || bucket.hour;

                      return (
                        <div
                          key={bucket.hour}
                          className="flex-1 flex flex-col items-center gap-1 h-full justify-end group"
                        >
                          <span className="text-[10px] text-ig-text font-medium">
                            {bucket.totalViews}
                          </span>
                          <div
                            style={{ height: `${heightPct}%` }}
                            className="w-full max-w-[28px] bg-gradient-to-t from-[#0095f6] to-purple-500 rounded-t-md transition-all"
                            title={t("timelineBarTooltip", {
                              hour: bucket.hour,
                              totalViews: bucket.totalViews,
                              uniqueViewers: bucket.uniqueViewers,
                            })}
                          />
                          <span className="text-[10px] text-ig-muted truncate">
                            {hourLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Viewers & Replies Tabs */}
              <div>
                <div className="flex border-b border-ig-border mb-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab("viewers")}
                    className={`flex-1 py-2 text-xs font-semibold border-b-2 transition-colors ${
                      activeTab === "viewers"
                        ? "border-ig-text text-ig-text"
                        : "border-transparent text-ig-muted hover:text-ig-text"
                    }`}
                  >
                    {t("viewersCount", { count: viewers.length })}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab("replies")}
                    className={`flex-1 py-2 text-xs font-semibold border-b-2 transition-colors ${
                      activeTab === "replies"
                        ? "border-ig-text text-ig-text"
                        : "border-transparent text-ig-muted hover:text-ig-text"
                    }`}
                  >
                    {t("repliesCount", { count: replies.length })}
                  </button>
                </div>

                {activeTab === "viewers" ? (
                  viewers.length === 0 ? (
                    <p className="text-xs text-ig-muted text-center py-6">
                      {t("noViewersYet")}
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {viewers.map((item) => {
                        const viewer = item.viewer;
                        if (!viewer) return null;

                        return (
                          <div
                            key={`${viewer._id}-${item._id}`}
                            className="flex items-center justify-between"
                          >
                            <div className="flex items-center gap-3">
                              <img
                                src={
                                  viewer.profilePicture || "/default-avatar.png"
                                }
                                alt={viewer.username}
                                className="w-9 h-9 rounded-full object-cover"
                              />
                              <div>
                                <p className="text-sm font-medium text-ig-text">
                                  {viewer.username}
                                </p>
                                <p className="text-[11px] text-ig-muted">
                                  {t("watchedProgress", {
                                    percentage: item.completionPercentage ?? 0,
                                    count: item.viewCount ?? 1,
                                  })}
                                </p>
                              </div>
                            </div>

                            {item.completed && (
                              <span className="text-[11px] bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded-full">
                                {t("completed")}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )
                ) : replies.length === 0 ? (
                  <p className="text-xs text-ig-muted text-center py-6">
                    {t("noRepliesYet")}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {replies.map((item) => (
                      <div
                        key={item._id}
                        className="flex items-start gap-3 bg-ig-hover border border-ig-border p-3 rounded-xl"
                      >
                        <img
                          src={
                            item.user?.profilePicture || "/default-avatar.png"
                          }
                          alt={item.user?.username || t("user")}
                          className="w-8 h-8 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-ig-text">
                            {item.user?.username}
                          </p>
                          <p className="text-sm text-ig-text mt-0.5 break-words">
                            {item.message}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
