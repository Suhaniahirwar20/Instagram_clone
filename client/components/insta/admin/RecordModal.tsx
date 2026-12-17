"use client";

import { FormEvent, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  X,
} from "lucide-react";
import { Section } from "./types";

interface Props {
  section: Exclude<Section, "Overview">;
  mode: "create" | "edit" | "delete";
  selectedRow: any;
  saving: boolean;
  onClose: () => void;
  onDelete: () => void;
  onSave: (e: FormEvent<HTMLFormElement>) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
}

const labelClass = "grid gap-1.5 text-[11px] font-semibold text-ig-muted";
const fieldClass =
  "h-9 px-3 rounded-lg border border-ig-border bg-ig-bg text-ig-text text-xs font-normal outline-none focus:border-[#0095f6] transition-colors";

function ReportedTargetPreview({
  row,
  t,
}: {
  row: any;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  const [slideIdx, setSlideIdx] = useState(0);

  const target =
    row.target ||
    row.targetDetails ||
    (typeof row.targetId === "object" ? row.targetId : null);

  const type = String(row.targetType || "").toLowerCase();

  if (!target) {
    return (
      <div className="rounded-xl border border-dashed border-ig-border bg-ig-bg/60 p-5 text-center grid gap-1.5">
        <AlertTriangle size={20} className="mx-auto text-amber-500" />
        <p className="text-xs font-semibold text-ig-text">
          {t("Target preview unavailable")}
        </p>
        <p className="text-[11px] text-ig-muted break-all">
          {t("Type")}:{" "}
          <span className="font-medium">{row.targetType || t("Unknown")}</span>{" "}
          · ID: {typeof row.targetId === "string" ? row.targetId : "N/A"}
        </p>
      </div>
    );
  }

  // 1. STORY PREVIEW (with multi-slide navigation + direct link)
  if (type === "story") {
    const slides =
      Array.isArray(target.media) && target.media.length > 0
        ? target.media
        : [target];
    const safeIdx = Math.min(slideIdx, slides.length - 1);
    const activeSlide = slides[safeIdx];
    const mediaUrl =
      activeSlide?.url ||
      activeSlide?.mediaUrl ||
      target.mediaUrl ||
      target.image;
    const isVideo =
      activeSlide?.type === "video" ||
      (typeof mediaUrl === "string" && /\.(mp4|webm|mov)$/i.test(mediaUrl));

    return (
      <div className="rounded-xl border border-ig-border bg-ig-bg overflow-hidden">
        <div className="px-3 py-2 border-b border-ig-border flex items-center justify-between text-[11px]">
          <span className="font-semibold text-ig-text">
            {t("Story by")} @{target.user?.username || "story_author"}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-ig-muted capitalize">
              {target.privacy === "closeFriends"
                ? t("Close Friends")
                : target.privacy === "followers"
                  ? t("Followers Only")
                  : t("Public")}{" "}
              · {safeIdx + 1}/{slides.length}
            </span>
            {mediaUrl && (
              <a
                href={mediaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#0095f6] hover:underline font-semibold"
              >
                {t("Open Story")} <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>

        <div className="relative bg-black flex items-center justify-center max-h-[320px] overflow-hidden">
          {mediaUrl ? (
            isVideo ? (
              <video
                src={mediaUrl}
                controls
                className="max-h-[320px] w-auto object-contain"
              />
            ) : (
              <img
                src={mediaUrl}
                alt={t("Story")}
                className="max-h-[320px] w-auto object-contain"
              />
            )
          ) : (
            <div className="py-12 text-xs text-neutral-400">
              {t("No story media")}
            </div>
          )}

          {slides.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                disabled={safeIdx === 0}
                className="absolute left-2 w-7 h-7 rounded-full bg-black/60 text-white grid place-items-center disabled:opacity-30 cursor-pointer"
              >
                <ChevronLeft size={15} />
              </button>
              <button
                type="button"
                onClick={() =>
                  setSlideIdx((i) => Math.min(slides.length - 1, i + 1))
                }
                disabled={safeIdx === slides.length - 1}
                className="absolute right-2 w-7 h-7 rounded-full bg-black/60 text-white grid place-items-center disabled:opacity-30 cursor-pointer"
              >
                <ChevronRight size={15} />
              </button>
            </>
          )}
        </div>

        <div className="p-3 flex items-center justify-between gap-2 border-t border-ig-border">
          <p className="text-xs text-ig-text truncate">
            {target.caption || (
              <span className="text-ig-muted italic">
                {t("No story caption")}
              </span>
            )}
          </p>
          {target.isDeleted && (
            <span className="text-[10px] font-semibold text-[#ff3040] shrink-0">
              {t("Hidden")}
            </span>
          )}
        </div>
      </div>
    );
  }

  // 2. POST PREVIEW (with carousel navigation + "View Post" link)
  if (type === "post") {
    const mediaList =
      Array.isArray(target.media) && target.media.length > 0
        ? target.media
        : target.image
          ? [target.image]
          : [];
    const safeIdx = Math.min(slideIdx, Math.max(0, mediaList.length - 1));
    const currentMedia = mediaList[safeIdx];
    const imageUrl =
      typeof currentMedia === "string"
        ? currentMedia
        : currentMedia?.url || currentMedia?.mediaUrl || currentMedia?.imageUrl;
    const isVideo =
      currentMedia?.type === "video" ||
      (typeof imageUrl === "string" && /\.(mp4|webm|mov)$/i.test(imageUrl));

    const authorUsername = target.user?.username;
    const postHref = authorUsername
      ? `/profile/${encodeURIComponent(authorUsername)}?postId=${target._id}`
      : null;

    return (
      <div className="rounded-xl border border-ig-border bg-ig-bg overflow-hidden">
        <div className="px-3 py-2 border-b border-ig-border flex items-center justify-between text-[11px]">
          <span className="font-semibold text-ig-text">
            {t("Post by")} @{authorUsername || "post_author"}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-ig-muted">
              {target.likesCount ?? 0} {t("likes")} ·{" "}
              {target.commentsCount ?? 0} {t("comments")}
            </span>
            {postHref && (
              <a
                href={postHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#0095f6] hover:underline font-semibold"
              >
                {t("View Post")} <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>

        {imageUrl && (
          <div className="relative bg-black flex items-center justify-center max-h-[280px] overflow-hidden">
            {isVideo ? (
              <video
                src={imageUrl}
                controls
                className="max-h-[280px] w-auto object-contain"
              />
            ) : (
              <img
                src={imageUrl}
                alt={t("Post")}
                className="max-h-[280px] w-auto object-contain"
              />
            )}

            {mediaList.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                  disabled={safeIdx === 0}
                  className="absolute left-2 w-7 h-7 rounded-full bg-black/60 text-white grid place-items-center disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft size={15} />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSlideIdx((i) => Math.min(mediaList.length - 1, i + 1))
                  }
                  disabled={safeIdx === mediaList.length - 1}
                  className="absolute right-2 w-7 h-7 rounded-full bg-black/60 text-white grid place-items-center disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight size={15} />
                </button>
              </>
            )}
          </div>
        )}

        <div className="p-3 grid gap-1">
          <p className="text-xs text-ig-text leading-relaxed">
            {target.caption || (
              <span className="text-ig-muted italic">{t("No caption")}</span>
            )}
          </p>
          {target.isDeleted && (
            <span className="text-[10px] font-semibold text-[#ff3040]">
              {t("Currently hidden/deleted")}
            </span>
          )}
        </div>
      </div>
    );
  }

  // 3. COMMENT PREVIEW
  if (type === "comment") {
    const postOwnerUsername =
      target.post?.user?.username || target.user?.username;
    const commentPostHref =
      target.post?._id && postOwnerUsername
        ? `/profile/${encodeURIComponent(postOwnerUsername)}?postId=${target.post._id}`
        : null;

    return (
      <div className="rounded-xl border border-ig-border bg-ig-bg p-3.5 grid gap-2">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-semibold text-ig-text">
            {t("Comment by")} @{target.user?.username || "commenter"}
          </span>
          {commentPostHref && (
            <a
              href={commentPostHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[#0095f6] hover:underline font-semibold"
            >
              {t("View Post")} <ExternalLink size={11} />
            </a>
          )}
        </div>
        <blockquote className="p-2.5 rounded-lg bg-ig-surface border-l-2 border-[#0095f6] text-xs text-ig-text">
          “{target.text}”
        </blockquote>
        {target.post?.caption && (
          <p className="text-[11px] text-ig-muted truncate">
            {t("On post")}: {target.post.caption}
          </p>
        )}
      </div>
    );
  }

  // 4. USER PREVIEW
  return (
    <div className="rounded-xl border border-ig-border bg-ig-bg p-3.5 flex items-center gap-3">
      <img
        src={target.profilePicture || "/default-avatar.png"}
        alt={target.username || t("User")}
        className="w-11 h-11 rounded-full object-cover border border-ig-border shrink-0"
      />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-ig-text truncate">
            {target.fullName || target.username}
          </p>
          {target.username && (
            <a
              href={`/profile/${target.username}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] text-[#0095f6] hover:underline font-semibold shrink-0"
            >
              {t("View Profile")} <ExternalLink size={11} />
            </a>
          )}
        </div>
        <p className="text-[11px] text-ig-muted truncate">
          @{target.username} · {target.email}
        </p>
        {target.bio && (
          <p className="text-[11px] text-ig-text mt-1 line-clamp-2">
            {target.bio}
          </p>
        )}
      </div>
    </div>
  );
}

export default function RecordModal({
  section,
  mode,
  selectedRow,
  saving,
  onClose,
  onDelete,
  onSave,
  t,
}: Props) {
  const isReportInspector = section === "Reports" && mode === "edit";

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full ${
          isReportInspector ? "max-w-[760px]" : "max-w-[440px]"
        } bg-ig-surface border border-ig-border rounded-2xl shadow-2xl overflow-hidden`}
      >
        {/* Modal Header */}
        <div className="px-5 pt-5 pb-4 border-b border-ig-border flex items-start justify-between gap-4">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-ig-muted">
              {mode === "create"
                ? t("NEW RECORD")
                : mode === "delete"
                  ? t("CONFIRM DELETE")
                  : t("RECORD DETAILS")}
            </span>
            <h2 className="text-lg font-bold text-ig-text mt-1">
              {mode === "create"
                ? section === "Users"
                  ? t("Add user")
                  : t("Subscriptions")
                : mode === "delete"
                  ? t("Delete record")
                  : isReportInspector
                    ? `${t("Report")}: ${selectedRow?.targetType || ""}`
                    : t("Edit record")}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t("Cancel")}
            className="w-8 h-8 rounded-lg border border-ig-border bg-ig-bg hover:bg-ig-hover text-ig-muted hover:text-ig-text grid place-items-center transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Delete Confirmation Body */}
        {mode === "delete" ? (
          <div className="p-5 grid gap-5">
            <p className="text-xs leading-relaxed text-ig-muted">
              {t("confirmDeleteMessage")}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3.5 rounded-lg border border-ig-border bg-ig-surface hover:bg-ig-hover text-ig-text text-xs font-medium transition-colors cursor-pointer"
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={onDelete}
                className="h-9 px-4 rounded-lg bg-[#ff3040] hover:bg-[#e02433] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {saving ? t("Please wait…") : t("Delete")}
              </button>
            </div>
          </div>
        ) : (
          /* Create / Edit Form */
          <form
            onSubmit={onSave}
            className="p-5 grid gap-4 max-h-[82vh] overflow-y-auto"
          >
            {mode === "create" && section === "Users" && (
              <>
                <label className={labelClass}>
                  {t("Name")}
                  <input
                    name="fullName"
                    required
                    placeholder={t("Name")}
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  {t("Username")}
                  <input
                    name="username"
                    required
                    placeholder={t("usernamePlaceholder")}
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  {t("Email address")}
                  <input
                    name="email"
                    type="email"
                    required
                    placeholder="user@example.com"
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  {t("Password")}
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={6}
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  {t("Role")}
                  <select
                    name="role"
                    defaultValue="USER"
                    className={fieldClass}
                  >
                    <option value="USER">USER</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </label>
                <label className={labelClass}>
                  {t("Plan")}
                  <select
                    name="plan"
                    defaultValue="free"
                    className={fieldClass}
                  >
                    <option value="free">{t("Free")}</option>
                    <option value="bronze">{t("Bronze")}</option>
                    <option value="silver">{t("Silver")}</option>
                    <option value="gold">{t("Gold")}</option>
                  </select>
                </label>
                <label className={labelClass}>
                  {t("Verified")}
                  <select
                    name="isVerified"
                    defaultValue="false"
                    className={fieldClass}
                  >
                    <option value="false">{t("Unverified")}</option>
                    <option value="true">{t("Verified")}</option>
                  </select>
                </label>
              </>
            )}

            {mode === "create" && section === "Subscriptions" && (
              <>
                <label className={labelClass}>
                  {t("User ID (MongoDB ObjectId)")}
                  <input
                    name="userId"
                    required
                    placeholder="665f..."
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  {t("Plan")}
                  <select
                    name="plan"
                    defaultValue="bronze"
                    className={fieldClass}
                  >
                    <option value="free">{t("Free")}</option>
                    <option value="bronze">{t("Bronze")}</option>
                    <option value="silver">{t("Silver")}</option>
                    <option value="gold">{t("Gold")}</option>
                  </select>
                </label>
                <label className={labelClass}>
                  {t("Status")}
                  <select
                    name="status"
                    defaultValue="active"
                    className={fieldClass}
                  >
                    <option value="active">{t("Active")}</option>
                    <option value="cancelled">{t("Cancelled")}</option>
                    <option value="expired">{t("Expired")}</option>
                  </select>
                </label>
              </>
            )}

            {mode === "edit" && section === "Users" && selectedRow && (
              <>
                <label className={labelClass}>
                  {t("Name")}
                  <input
                    name="fullName"
                    defaultValue={selectedRow.fullName || ""}
                    required
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  {t("Status")}
                  <select
                    name="isSuspended"
                    defaultValue={String(Boolean(selectedRow.isSuspended))}
                    className={fieldClass}
                  >
                    <option value="false">{t("Active")}</option>
                    <option value="true">{t("Suspended")}</option>
                  </select>
                </label>
                <label className={labelClass}>
                  {t("Verified")}
                  <select
                    name="isVerified"
                    defaultValue={String(Boolean(selectedRow.isVerified))}
                    className={fieldClass}
                  >
                    <option value="false">{t("Unverified")}</option>
                    <option value="true">{t("Verified")}</option>
                  </select>
                </label>
                <label className={labelClass}>
                  {t("Role")}
                  <select
                    name="role"
                    defaultValue={selectedRow.role || "USER"}
                    className={fieldClass}
                  >
                    <option value="USER">USER</option>
                    <option value="ADMIN">ADMIN</option>
                  </select>
                </label>
              </>
            )}

            {mode === "edit" && section === "Posts" && selectedRow && (
              <>
                <label className={labelClass}>
                  {t("Caption")}
                  <input
                    name="caption"
                    defaultValue={selectedRow.caption || ""}
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  {t("Visibility")}
                  <select
                    name="visibility"
                    defaultValue={selectedRow.visibility || "public"}
                    className={fieldClass}
                  >
                    <option value="public">{t("Public")}</option>
                    <option value="followers">{t("Followers Only")}</option>
                    <option value="private">{t("Private")}</option>
                  </select>
                </label>
                <label className={labelClass}>
                  {t("Status")}
                  <select
                    name="isDeleted"
                    defaultValue={String(Boolean(selectedRow.isDeleted))}
                    className={fieldClass}
                  >
                    <option value="false">{t("Active")}</option>
                    <option value="true">{t("Hidden")}</option>
                  </select>
                </label>
              </>
            )}

            {mode === "edit" && section === "Stories" && selectedRow && (
              <>
                <label className={labelClass}>
                  {t("Visibility")}
                  <select
                    name="privacy"
                    defaultValue={selectedRow.privacy || "public"}
                    className={fieldClass}
                  >
                    <option value="public">{t("Public")}</option>
                    <option value="followers">{t("Followers Only")}</option>
                    <option value="closeFriends">{t("Close Friends")}</option>
                  </select>
                </label>
                <label className={labelClass}>
                  {t("Status")}
                  <select
                    name="isDeleted"
                    defaultValue={String(Boolean(selectedRow.isDeleted))}
                    className={fieldClass}
                  >
                    <option value="false">{t("Active")}</option>
                    <option value="true">{t("Hidden")}</option>
                  </select>
                </label>
              </>
            )}

            {mode === "edit" && section === "Comments" && selectedRow && (
              <>
                <label className={labelClass}>
                  {t("Comment")}
                  <input
                    name="text"
                    defaultValue={selectedRow.text || ""}
                    required
                    className={fieldClass}
                  />
                </label>
                <label className={labelClass}>
                  {t("Reported")}
                  <select
                    name="isReported"
                    defaultValue={String(Boolean(selectedRow.isReported))}
                    className={fieldClass}
                  >
                    <option value="false">{t("Visible")}</option>
                    <option value="true">{t("Reported")}</option>
                  </select>
                </label>
                <label className={labelClass}>
                  {t("Status")}
                  <select
                    name="isDeleted"
                    defaultValue={String(Boolean(selectedRow.isDeleted))}
                    className={fieldClass}
                  >
                    <option value="false">{t("Active")}</option>
                    <option value="true">{t("Hidden")}</option>
                  </select>
                </label>
              </>
            )}

            {mode === "edit" && section === "Subscriptions" && selectedRow && (
              <>
                <label className={labelClass}>
                  {t("Plan")}
                  <select
                    name="plan"
                    defaultValue={selectedRow.plan || "free"}
                    className={fieldClass}
                  >
                    <option value="free">{t("Free")}</option>
                    <option value="bronze">{t("Bronze")}</option>
                    <option value="silver">{t("Silver")}</option>
                    <option value="gold">{t("Gold")}</option>
                  </select>
                </label>
                <label className={labelClass}>
                  {t("Status")}
                  <select
                    name="status"
                    defaultValue={selectedRow.status || "active"}
                    className={fieldClass}
                  >
                    <option value="active">{t("Active")}</option>
                    <option value="cancelled">{t("Cancelled")}</option>
                    <option value="expired">{t("Expired")}</option>
                  </select>
                </label>
              </>
            )}

            {/* REPORT DETAIL INSPECTOR (2-Column: Content Preview + Moderation Controls) */}
            {isReportInspector && selectedRow && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {/* Left Column: Reported Story / Post / Comment / User */}
                <div className="grid gap-2 content-start">
                  <span className="text-[11px] font-semibold text-ig-muted">
                    {t("Reported Content")} ({selectedRow.targetType})
                  </span>
                  <ReportedTargetPreview row={selectedRow} t={t} />
                </div>

                {/* Right Column: Report Metadata + Resolution Form */}
                <div className="grid gap-3.5 content-start">
                  <div className="rounded-xl border border-ig-border bg-ig-bg p-3 grid gap-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-ig-muted">
                        {t("Reported by")}
                      </span>
                      <span className="font-semibold text-ig-text">
                        @{selectedRow.reporter?.username || "user"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-ig-muted">
                        {t("Reason")}
                      </span>
                      <span className="font-semibold text-[#ff3040]">
                        {selectedRow.reason}
                      </span>
                    </div>
                    {selectedRow.description && (
                      <div className="pt-1 border-t border-ig-border">
                        <span className="block text-[10px] uppercase tracking-wider text-ig-muted mb-0.5">
                          {t("Details")}
                        </span>
                        <p className="text-[11px] text-ig-text leading-relaxed">
                          {selectedRow.description}
                        </p>
                      </div>
                    )}
                  </div>

                  {["post", "story", "comment", "user"].includes(
                    String(selectedRow.targetType).toLowerCase(),
                  ) && (
                    <label className="flex items-center gap-2.5 p-2.5 rounded-lg border border-[#ff3040]/30 bg-[#ff3040]/5 cursor-pointer">
                      <input
                        type="checkbox"
                        name="hideTarget"
                        value="true"
                        defaultChecked={Boolean(
                          selectedRow.target?.isDeleted ||
                          selectedRow.target?.isSuspended,
                        )}
                        className="accent-[#ff3040] w-4 h-4 cursor-pointer"
                      />
                      <span className="text-xs font-medium text-ig-text">
                        {String(selectedRow.targetType).toLowerCase() === "user"
                          ? t("Suspend reported user account")
                          : t("Hide reported target", {
                              targetType: selectedRow.targetType,
                            })}
                      </span>
                    </label>
                  )}

                  <label className={labelClass}>
                    {t("Status")}
                    <select
                      name="status"
                      defaultValue={selectedRow.status || "pending"}
                      className={fieldClass}
                    >
                      <option value="pending">{t("pending")}</option>
                      <option value="reviewed">{t("reviewed")}</option>
                      <option value="resolved">{t("resolved")}</option>
                      <option value="dismissed">{t("dismissed")}</option>
                    </select>
                  </label>

                  <label className={labelClass}>
                    {t("Resolution note")}
                    <textarea
                      name="resolutionNote"
                      rows={3}
                      defaultValue={selectedRow.resolutionNote || ""}
                      placeholder={t("resolutionNotePlaceholder")}
                      className="p-2.5 rounded-lg border border-ig-border bg-ig-bg text-ig-text text-xs font-normal outline-none focus:border-[#0095f6] transition-colors resize-none"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* Form Footer Buttons */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-ig-border">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-3.5 rounded-lg border border-ig-border bg-ig-surface hover:bg-ig-hover text-ig-text text-xs font-medium transition-colors cursor-pointer"
              >
                {t("Cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="h-9 px-4 rounded-lg bg-[#0095f6] hover:bg-[#1877f2] disabled:opacity-50 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {saving ? t("Please wait…") : t("Save changes")}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
