"use client";

import {
  CalendarClock,
  ChevronDown,
  ChevronLeft,
  Crown,
  ImageIcon,
  MapPin,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { uploadImage } from "@/lib/imgbbService";
import axiosInstance from "@/lib/axios";
import { toast } from "../ui/toast";
import useAuthStore from "@/store/authStore";
import useSubscriptionStore from "@/store/subscriptionStore";
import UpgradePlanModal from "./UpgradePlanModal";
import { useTranslations } from "next-intl";

type Stage = "select" | "crop" | "share";
type AspectRatio = "original" | "1:1" | "4:5" | "16:9";

const MAX_SCHEDULED_POSTS = 2;

const toLocalDateTimeInput = (date: Date) => {
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
};

const sampleImages = [
  "https://images.pexels.com/photos/3225517/pexels-photo-3225517.jpeg?auto=compress&cs=tinysrgb&w=300",
  "https://images.pexels.com/photos/1640777/pexels-photo-1640777.jpeg?auto=compress&cs=tinysrgb&w=300",
  "https://images.pexels.com/photos/3165335/pexels-photo-3165335.jpeg?auto=compress&cs=tinysrgb&w=300",
  "https://images.pexels.com/photos/1581554/pexels-photo-1581554.jpeg?auto=compress&cs=tinysrgb&w=300",
  "https://images.pexels.com/photos/2827392/pexels-photo-2827392.jpeg?auto=compress&cs=tinysrgb&w=300",
  "https://images.pexels.com/photos/1183992/pexels-photo-1183992.jpeg?auto=compress&cs=tinysrgb&w=300",
  "https://images.pexels.com/photos/1323550/pexels-photo-1323550.jpeg?auto=compress&cs=tinysrgb&w=300",
  "https://images.pexels.com/photos/3408744/pexels-photo-3408744.jpeg?auto=compress&cs=tinysrgb&w=300",
];

type AspectTranslationKey =
  | "original"
  | "squareRatio"
  | "portraitRatio"
  | "landscapeRatio";

const aspectOptions: {
  value: AspectRatio;
  css: string;
  translationKey: AspectTranslationKey;
}[] = [
  {
    value: "original",
    css: "",
    translationKey: "original",
  },
  {
    value: "1:1",
    css: "aspect-square",
    translationKey: "squareRatio",
  },
  {
    value: "4:5",
    css: "aspect-[4/5]",
    translationKey: "portraitRatio",
  },
  {
    value: "16:9",
    css: "aspect-video",
    translationKey: "landscapeRatio",
  },
];

interface CreatePostModalProps {
  onClose: () => void;
}

const Createpostmodel = ({ onClose }: CreatePostModalProps) => {
  const t = useTranslations("Common");
  const [stage, setStage] = useState<Stage>("select");
  const [image, setImage] = useState<string | null>(null);
  const [ratio, setRatio] = useState<AspectRatio>("1:1");
  const [caption, setCaption] = useState("");
  const [location, setLocation] = useState("");
  const [taggedUsersInput, setTaggedUsersInput] = useState("");
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledAt, setScheduledAt] = useState("");
  const [activeScheduledCount, setActiveScheduledCount] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [shared, setShared] = useState(false);
  const [accessOpen, setAccessOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [enhancedCaption, setEnhancedCaption] = useState(false);
  const [upgradeModalOpen, setUpgradeModalOpen] = useState(false);
  const [limitErrorMessage, setLimitErrorMessage] = useState<
    string | undefined
  >(undefined);

  const user = useAuthStore((state) => state.user);
  const subscription = useSubscriptionStore((state) => state.subscription);
  const fetchSubscription = useSubscriptionStore(
    (state) => state.fetchSubscription,
  );
  const setSubscription = useSubscriptionStore(
    (state) => state.setSubscription,
  );

  useEffect(() => {
    void fetchSubscription();

    // Fetch current active scheduled posts count to enforce the 2-post limit in UI
    axiosInstance
      .get("/scheduled-posts?status=scheduled")
      .then((res) => {
        setActiveScheduledCount((res.data?.data || []).length);
      })
      .catch(() => {});
  }, [fetchSubscription]);

  const baseUsed =
    subscription?.plan === "free"
      ? (subscription?.lifetimeFreePostsUsed ?? subscription?.postsUsed ?? 0)
      : (subscription?.postsUsed ?? 0);
  const effectiveUsed = baseUsed + activeScheduledCount;
  const isQuotaReached = Boolean(
    subscription &&
    !subscription.isUnlimited &&
    subscription.postLimit !== null &&
    effectiveUsed >= subscription.postLimit,
  );

  const isScheduleQueueFull = activeScheduledCount >= MAX_SCHEDULED_POSTS;

  const handleenhancedcaption = async () => {
    if (!caption.trim()) {
      toast.add({
        type: "error",
        title: t("writeCaptionFirst"),
      });
      return;
    }
    try {
      setEnhancedCaption(true);
      const res = await axiosInstance.post("/ai/caption", {
        prompt: caption,
      });
      if (res.data.success) {
        setCaption(res.data.caption);
      }
    } catch (error: any) {
      console.error("AI caption error:", error);

      toast.add({
        type: "error",
        title:
          error.response?.data?.message ||
          error.message ||
          t("failedToEnhanceCaption"),
      });
    } finally {
      setEnhancedCaption(false);
    }
  };

  const fileRef = useRef<HTMLInputElement>(null);

  const pickFile = (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.add({
        type: "error",
        title: t("selectValidImage"),
      });
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      toast.add({
        type: "error",
        title: t("imageSizeLimit"),
      });
      return;
    }

    setSelectedFile(file);
    setImage(URL.createObjectURL(file));
    setStage("crop");
  };

  const pickSampleImage = async (url: string) => {
    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(t("unableToFetchSampleImage"));
      }
      const blob = await response.blob();

      const file = new File([blob], "sample-image.jpg", {
        type: blob.type,
      });

      pickFile(file);
    } catch (error) {
      console.error("Sample image error:", error);

      toast.add({
        type: "error",
        title: t("unableToLoadSampleImage"),
      });
    }
  };

  useEffect(() => {
    return () => {
      if (image) {
        URL.revokeObjectURL(image);
      }
    };
  }, [image]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) pickFile(file);
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      pickFile(file);
    }
  };

  const handleShare = async () => {
    if (!selectedFile) {
      toast.add({
        type: "error",
        title: t("selectImageFirst"),
      });
      return;
    }

    if (isQuotaReached) {
      setLimitErrorMessage(
        t("postLimitReachedMessage", {
          limit: subscription?.postLimit ?? 0,
          planName: subscription?.planName ?? "",
        }),
      );
      setUpgradeModalOpen(true);
      return;
    }

    if (isScheduled) {
      if (isScheduleQueueFull) {
        toast.add({
          type: "error",
          title: t("maxScheduledPosts", { max: MAX_SCHEDULED_POSTS }),
        });
        return;
      }

      const parsedDate = new Date(scheduledAt);
      if (
        !scheduledAt ||
        Number.isNaN(parsedDate.getTime()) ||
        parsedDate.getTime() <= Date.now()
      ) {
        toast.add({
          type: "error",
          title: t("invalidScheduleDate"),
        });
        return;
      }
    }

    if (sharing) return;

    setSharing(true);

    try {
      // Step 1: Upload image
      const uploadedImage = await uploadImage(selectedFile);

      // Parse comma-separated @usernames or ObjectIds for backend resolution
      const taggedUsers = taggedUsersInput
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean);

      // Step 2: Create immediate or scheduled post
      if (isScheduled) {
        const res = await axiosInstance.post("/scheduled-posts", {
          caption,
          location,
          taggedUsers,
          media: [
            {
              url: uploadedImage.url || uploadedImage,
              type: "image",
            },
          ],
          scheduledAt: new Date(scheduledAt).toISOString(),
        });

        if (!res.data.success) {
          throw new Error(res.data.message || t("failedToSchedulePost"));
        }

        toast.add({
          type: "success",
          title: t("postScheduledSuccessfully"),
        });
      } else {
        const res = await axiosInstance.post("/posts", {
          caption,
          location,
          taggedUsers,
          media: [uploadedImage],
        });

        if (!res.data.success) {
          throw new Error(res.data.message || t("failedToCreatePost"));
        }

        if (res.data.subscription) {
          setSubscription(res.data.subscription);
        }

        toast.add({
          type: "success",
          title: t("postedSuccessfully"),
        });
      }

      setShared(true);

      // Step 4: Reset after success
      setTimeout(() => {
        setCaption("");
        setLocation("");
        setTaggedUsersInput("");
        setIsScheduled(false);
        setScheduledAt("");
        setSelectedFile(null);
        setImage(null);
        setStage("select");
        setShared(false);
        onClose();
      }, 1200);
    } catch (error: any) {
      console.error("Post creation error:", error);

      if (
        error.response?.status === 403 &&
        error.response?.data?.code === "POST_LIMIT_REACHED"
      ) {
        setLimitErrorMessage(error.response?.data?.message);
        setUpgradeModalOpen(true);
        void fetchSubscription();
      } else {
        toast.add({
          type: "error",
          title:
            error.response?.data?.message ||
            error.message ||
            t("unableToPublishPost"),
        });
      }
    } finally {
      setSharing(false);
    }
  };

  const imgClass = aspectOptions.find((o) => o.value === ratio)?.css ?? "";
  const title = {
    select: t("createNewPost"),
    crop: t("crop"),
    share: t("createNewPost"),
  }[stage];

  const handleBack = () => {
    if (stage === "share") setStage("crop");
    else if (stage === "crop") {
      setStage("select");
      setImage(null);
    } else onClose();
  };

  const minScheduleTime = toLocalDateTimeInput(
    new Date(Date.now() + 2 * 60 * 1000),
  );

  return (
    <div className="fixed inset-0 z-[150] bg-black/70 flex items-center justify-center p-4">
      <div
        className="bg-card text-card-foreground border border-border rounded-xl overflow-hidden w-full max-w-[860px] shadow-2xl flex flex-col"
        style={{ maxHeight: "92vh" }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-ig-border shrink-0">
          <button
            onClick={handleBack}
            aria-label={stage === "select" ? t("close") : t("goBack")}
            className="p-1 text-ig-text hover:opacity-60 transition-opacity"
          >
            {stage === "select" ? (
              <X size={20} />
            ) : (
              <ChevronLeft size={22} strokeWidth={2} />
            )}
          </button>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-ig-text">{title}</h2>
            {subscription && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  isQuotaReached
                    ? "bg-red-500/15 text-red-600"
                    : "bg-[#E7F3FF] text-[#0064E0] dark:bg-[#0064E0]/20 dark:text-[#4599FF]"
                }`}
              >
                <Crown size={11} />
                {subscription.isUnlimited
                  ? t("planUnlimited", { planName: subscription.planName })
                  : t("postsUsedQuota", {
                      used: effectiveUsed,
                      limit: subscription.postLimit ?? 0,
                    })}
              </span>
            )}
          </div>
          {stage === "select" ? (
            <div className="w-8" />
          ) : stage === "crop" ? (
            <button
              onClick={() => setStage("share")}
              className="text-sm font-semibold text-[#0095f6] hover:text-[#1877f2] transition-colors"
            >
              {t("next")}
            </button>
          ) : (
            <button
              onClick={handleShare}
              disabled={sharing || shared}
              className="text-sm font-semibold text-[#0095f6] hover:text-[#1877f2] disabled:opacity-50 transition-colors"
            >
              {shared
                ? isScheduled
                  ? t("scheduled")
                  : t("shared")
                : sharing
                  ? isScheduled
                    ? t("scheduling")
                    : t("sharing")
                  : isScheduled
                    ? t("schedule")
                    : t("share")}
            </button>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {/* ── Stage 1: Select ── */}
          {stage === "select" && (
            <div>
              <div
                className={`flex flex-col items-center justify-center py-14 gap-5 border-b border-ig-border transition-colors cursor-pointer ${
                  dragging ? "bg-[#0095f6]/10" : "hover:bg-ig-hover"
                }`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileRef.current?.click()}
              >
                <div className="w-20 h-20 rounded-full bg-ig-hover flex items-center justify-center">
                  <ImageIcon
                    size={40}
                    strokeWidth={1}
                    className="text-ig-text"
                  />
                </div>
                <p className="text-xl text-ig-text">
                  {dragging ? t("dropPhotoHere") : t("dragPhotosVideosHere")}
                </p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    fileRef.current?.click();
                  }}
                  className="px-5 py-2 bg-[#0095f6] text-white text-sm font-semibold rounded-lg hover:bg-[#1877f2] transition-colors"
                >
                  {t("selectFromComputer")}
                </button>
              </div>
              <div className="p-4">
                <p className="text-sm font-semibold text-ig-text mb-3">
                  {t("chooseSamplePhoto")}
                </p>
                <div className="grid grid-cols-4 gap-1">
                  {sampleImages.map((url, i) => (
                    <button
                      key={i}
                      onClick={() => pickSampleImage(url)}
                      className="aspect-square overflow-hidden rounded-sm hover:opacity-80 transition-opacity"
                    >
                      <img
                        src={url}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── Stage 2: Crop ── */}
          {stage === "crop" && image && (
            <div>
              <div
                className="bg-black flex items-center justify-center overflow-hidden"
                style={{ minHeight: 380 }}
              >
                <div
                  className={`w-full max-w-[560px] overflow-hidden ${imgClass}`}
                >
                  <img
                    src={image}
                    alt={t("imagePreview")}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
              <div className="flex items-center justify-center gap-2 p-4 border-t border-ig-border">
                {aspectOptions.map(({ value, translationKey }) => (
                  <button
                    key={value}
                    onClick={() => setRatio(value)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                      ratio === value
                        ? "bg-ig-text text-ig-surface"
                        : "bg-ig-hover text-ig-muted hover:bg-ig-border"
                    }`}
                  >
                    {t(translationKey)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── Stage 3: Share ── */}
          {stage === "share" && image && (
            <div className="flex flex-col md:flex-row min-h-[480px]">
              {/* Preview */}
              <div className="bg-black md:w-[52%] flex items-center justify-center shrink-0 min-h-[260px]">
                <img
                  src={image}
                  alt={t("imagePreview")}
                  className="w-full max-h-[540px] object-contain"
                />
              </div>

              {/* Details */}
              <div className="flex-1 flex flex-col overflow-y-auto divide-y divide-ig-border">
                {/* User + caption */}
                <div className="p-4 flex gap-3">
                  <img
                    src={user?.profilePicture || "/default-avatar.png"}
                    alt={user?.username || t("user")}
                    className="w-8 h-8 rounded-full object-cover shrink-0"
                  />
                  <div className="flex-1">
                    <p className="text-xs font-semibold text-ig-text mb-1">
                      {user?.username}
                    </p>
                    <button
                      type="button"
                      onClick={handleenhancedcaption}
                      disabled={enhancedCaption}
                      className="text-xs font-semibold text-[#0095f6] hover:text-[#1877f2] disabled:opacity-50 bg-gray-200 p-2 rounded-xl mb-2"
                    >
                      {enhancedCaption
                        ? t("enhancing")
                        : "✨ " + t("enhanceCaptionWithAI")}
                    </button>

                    <textarea
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder={t("writeCaptionPlaceholder")}
                      rows={5}
                      maxLength={2200}
                      className="w-full text-sm text-ig-text placeholder:text-ig-muted outline-none resize-none"
                    />
                    <div className="flex justify-end mt-1">
                      <span className="text-xs text-[#c7c7c7]">
                        {caption.length}/2,200
                      </span>
                    </div>
                  </div>
                </div>

                {/* Location */}
                <div className="flex items-center justify-between px-4 py-3">
                  <input
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={t("addLocation")}
                    className="text-sm text-ig-text placeholder:text-ig-muted outline-none flex-1 bg-transparent"
                  />
                  <MapPin size={18} className="text-ig-muted shrink-0" />
                </div>

                {/* Tag Users */}
                <div className="flex items-center justify-between px-4 py-3">
                  <input
                    type="text"
                    value={taggedUsersInput}
                    onChange={(e) => setTaggedUsersInput(e.target.value)}
                    placeholder={t("tagUsersPlaceholder")}
                    className="text-sm text-ig-text placeholder:text-ig-muted outline-none flex-1 bg-transparent"
                  />
                  <UserPlus size={18} className="text-ig-muted shrink-0" />
                </div>

                {/* Schedule Post Toggle & Date Picker */}
                <div className="px-4 py-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <CalendarClock size={18} className="text-[#0095f6]" />
                      <div>
                        <p className="text-sm font-medium text-ig-text">
                          {t("schedulePost")}
                        </p>
                        <p className="text-xs text-ig-muted">
                          {t("scheduledSlotsUsed", {
                            used: activeScheduledCount,
                            max: MAX_SCHEDULED_POSTS,
                          })}
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex cursor-pointer shrink-0">
                      <input
                        type="checkbox"
                        checked={isScheduled}
                        disabled={isScheduleQueueFull && !isScheduled}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setIsScheduled(checked);
                          if (checked && !scheduledAt) {
                            setScheduledAt(
                              toLocalDateTimeInput(
                                new Date(Date.now() + 15 * 60 * 1000),
                              ),
                            );
                          }
                        }}
                        className="sr-only peer"
                      />
                      <div className="w-10 h-6 bg-ig-border rounded-full peer-checked:bg-[#0095f6] peer-disabled:opacity-40 transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-ig-surface after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:after:translate-x-4" />
                    </label>
                  </div>

                  {isScheduleQueueFull && (
                    <p className="mt-2 text-xs text-amber-600">
                      {t("scheduleQueueFullMessage", {
                        max: MAX_SCHEDULED_POSTS,
                      })}
                    </p>
                  )}

                  {isScheduled && (
                    <div className="mt-3">
                      <label className="block text-xs font-medium text-ig-muted mb-1">
                        {t("publishDateTimeLocal")}
                      </label>
                      <input
                        type="datetime-local"
                        value={scheduledAt}
                        min={minScheduleTime}
                        onChange={(e) => setScheduledAt(e.target.value)}
                        className="w-full text-sm text-ig-text border border-ig-border rounded-lg px-3 py-2 outline-none focus:border-[#0095f6] bg-transparent"
                      />
                    </div>
                  )}
                </div>

                {/* Accessibility */}
                <div>
                  <button
                    onClick={() => setAccessOpen((o) => !o)}
                    className="flex items-center justify-between w-full px-4 py-3"
                  >
                    <span className="text-sm text-ig-text">
                      {t("accessibility")}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`text-ig-muted transition-transform duration-200 ${accessOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {accessOpen && (
                    <div className="px-4 pb-4">
                      <p className="text-xs text-ig-muted mb-2">
                        {t("altTextDescription")}
                      </p>
                      <input
                        type="text"
                        placeholder={t("writeAltText")}
                        className="w-full text-xs text-ig-text border border-ig-border rounded px-3 py-2 outline-none focus:border-ig-muted"
                      />
                    </div>
                  )}
                </div>

                {/* Advanced settings */}
                <div>
                  <button
                    onClick={() => setAdvancedOpen((o) => !o)}
                    className="flex items-center justify-between w-full px-4 py-3"
                  >
                    <span className="text-sm text-ig-text">
                      {t("advancedSettings")}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`text-ig-muted transition-transform duration-200 ${advancedOpen ? "rotate-180" : ""}`}
                    />
                  </button>
                  {advancedOpen && (
                    <div className="px-4 pb-4 flex flex-col gap-4">
                      {[
                        {
                          label: t("hideLikeViewCounts"),
                          sub: t("hideLikeViewCountsDescription"),
                        },
                        {
                          label: t("turnOffCommenting"),
                          sub: t("turnOffCommentingDescription"),
                        },
                      ].map(({ label, sub }) => (
                        <div
                          key={label}
                          className="flex items-start justify-between gap-4"
                        >
                          <div>
                            <p className="text-sm text-ig-text">{label}</p>
                            <p className="text-xs text-ig-muted mt-0.5">
                              {sub}
                            </p>
                          </div>
                          <label className="relative inline-flex cursor-pointer shrink-0 mt-0.5">
                            <input type="checkbox" className="sr-only peer" />
                            <div className="w-10 h-6 bg-ig-border rounded-full peer-checked:bg-[#0095f6] transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:bg-ig-surface after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:after:translate-x-4" />
                          </label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Success state */}
                {shared && (
                  <div className="flex flex-col items-center py-10 gap-3 px-4">
                    <div className="w-16 h-16 rounded-full bg-[#0095f6] flex items-center justify-center">
                      <svg
                        width="30"
                        height="30"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="white"
                        strokeWidth="2.5"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                    <p className="text-lg font-semibold text-ig-text">
                      {isScheduled
                        ? t("postScheduledSuccessfully")
                        : t("postSharedSuccess")}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <UpgradePlanModal
        open={upgradeModalOpen}
        onClose={() => setUpgradeModalOpen(false)}
        onNavigate={onClose}
        planName={subscription?.planName}
        postsUsed={effectiveUsed}
        postLimit={subscription?.postLimit}
        message={limitErrorMessage}
      />
    </div>
  );
};

export default Createpostmodel;
