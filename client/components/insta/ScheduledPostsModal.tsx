"use client";

import { useCallback, useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";
import { Calendar, Clock, Edit3, MapPin, Trash2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

interface ScheduledPostItem {
  _id: string;
  caption: string;
  location?: string;
  hashtags?: string[];
  scheduledAt: string;
  publishedAt?: string;
  status: "scheduled" | "publishing" | "published" | "cancelled" | "failed";
  lastError?: string;
  media: { url: string; type: "image" | "video" }[];
}

// Formats an ISO date string into local "YYYY-MM-DDTHH:mm" for <input type="datetime-local">
const toLocalDateTimeInput = (isoString: string) => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "";
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
};

export default function ScheduledPostsModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("Common");
  const locale = useLocale();

  const [posts, setPosts] = useState<ScheduledPostItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<ScheduledPostItem | null>(null);
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const statusLabels: Record<ScheduledPostItem["status"], string> = {
    scheduled: t("statusScheduled"),
    publishing: t("statusPublishing"),
    published: t("statusPublished"),
    cancelled: t("statusCancelled"),
    failed: t("statusFailed"),
  };

  const fetchPosts = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const res = await axiosInstance.get("/scheduled-posts");
      setPosts(res.data.data || []);
    } catch {
      setError(t("failedToLoadScheduledPosts"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    if (isOpen) {
      setEditing(null);
      setConfirmCancelId(null);
      fetchPosts();
    }
  }, [isOpen, fetchPosts]);

  if (!isOpen) return null;

  const handleSaveEdit = async () => {
    if (!editing) return;

    const parsedDate = new Date(scheduledAt);
    if (
      !scheduledAt ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.getTime() <= Date.now()
    ) {
      setError(t("scheduledDateMustBeFuture"));
      return;
    }

    try {
      setSaving(true);
      setError("");
      await axiosInstance.patch(`/scheduled-posts/${editing._id}`, {
        caption,
        location,
        scheduledAt: parsedDate.toISOString(),
      });
      setEditing(null);
      fetchPosts();
    } catch (err: any) {
      setError(
        err?.response?.data?.message || t("failedToUpdateScheduledPost"),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (id: string) => {
    try {
      setError("");
      await axiosInstance.delete(`/scheduled-posts/${id}`);
      setConfirmCancelId(null);
      fetchPosts();
    } catch (err: any) {
      setError(
        err?.response?.data?.message || t("failedToCancelScheduledPost"),
      );
    }
  };

  const minDateTime = toLocalDateTimeInput(
    new Date(Date.now() + 60 * 1000).toISOString(),
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-neutral-200 bg-white p-6 text-neutral-900 shadow-xl dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100">
        <div className="mb-4 flex items-center justify-between border-b border-neutral-200 pb-3 dark:border-neutral-800">
          <h2 className="text-lg font-semibold">{t("scheduledPosts")}</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X size={20} />
          </button>
        </div>

        {error && (
          <div className="mb-3 rounded-lg bg-red-500/10 p-3 text-sm text-red-500">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-10 text-center text-sm text-neutral-500">
            {t("loading")}
          </div>
        ) : posts.length === 0 ? (
          <div className="py-10 text-center text-sm text-neutral-500">
            {t("noScheduledPostsFound")}
          </div>
        ) : (
          <div className="max-h-[60vh] space-y-3 overflow-y-auto pr-1">
            {posts.map((post) => (
              <div
                key={post._id}
                className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-4 dark:border-neutral-800 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  {post.media?.[0]?.url && (
                    <img
                      src={post.media[0].url}
                      alt={t("preview")}
                      className="h-14 w-14 rounded-lg object-cover"
                    />
                  )}
                  <div>
                    <p className="line-clamp-2 text-sm font-medium">
                      {post.caption || t("noCaption")}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-neutral-500 dark:text-neutral-400">
                      <span className="inline-flex items-center gap-1">
                        <Calendar size={12} />
                        {new Date(post.scheduledAt).toLocaleDateString(locale)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} />
                        {new Date(post.scheduledAt).toLocaleTimeString(locale, {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                      {post.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} />
                          {post.location}
                        </span>
                      )}
                      <span className="rounded-full bg-neutral-100 px-2 py-0.5 font-medium capitalize dark:bg-neutral-800">
                        {statusLabels[post.status] || post.status}
                      </span>
                    </div>
                    {post.status === "failed" && post.lastError && (
                      <p className="mt-1 text-xs text-red-500">
                        {post.lastError}
                      </p>
                    )}
                  </div>
                </div>

                {post.status === "scheduled" && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setConfirmCancelId(null);
                        setError("");
                        setEditing(post);
                        setCaption(post.caption || "");
                        setLocation(post.location || "");
                        setScheduledAt(toLocalDateTimeInput(post.scheduledAt));
                      }}
                      className="rounded-lg border border-neutral-200 p-2 hover:bg-neutral-100 dark:border-neutral-700 dark:hover:bg-neutral-800"
                      title={t("editReschedule")}
                    >
                      <Edit3 size={15} />
                    </button>
                    <button
                      onClick={() => {
                        setEditing(null);
                        setConfirmCancelId(post._id);
                      }}
                      className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 dark:border-red-900/50 dark:hover:bg-red-950/30"
                      title={t("cancel")}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {editing && (
          <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4 dark:border-neutral-800 dark:bg-neutral-950">
            <h3 className="mb-2 text-sm font-semibold">
              {t("editReschedule")}
            </h3>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="mb-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              placeholder={t("captionAndHashtags")}
            />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="mb-2 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
              placeholder={t("locationOptional")}
            />
            <input
              type="datetime-local"
              value={scheduledAt}
              min={minDateTime}
              onChange={(e) => setScheduledAt(e.target.value)}
              className="mb-3 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm dark:border-neutral-700 dark:bg-neutral-900"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setEditing(null)}
                disabled={saving}
                className="rounded-lg px-3 py-1.5 text-sm"
              >
                {t("cancel")}
              </button>
              <button
                onClick={handleSaveEdit}
                disabled={saving}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? t("saving") : t("save")}
              </button>
            </div>
          </div>
        )}

        {confirmCancelId && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-900/50 dark:bg-red-950/20">
            <p className="mb-3 text-sm">{t("confirmCancelScheduledPost")}</p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmCancelId(null)}
                className="rounded-lg px-3 py-1.5 text-sm"
              >
                {t("keep")}
              </button>
              <button
                onClick={() => handleCancel(confirmCancelId)}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700"
              >
                {t("confirmCancel")}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
