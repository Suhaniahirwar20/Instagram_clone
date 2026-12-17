"use client";

import { useState, useRef } from "react";
import {
  X,
  ImagePlus,
  Globe,
  Users,
  Star,
  Trash2,
  Loader2,
  Plus,
} from "lucide-react";
import { useTranslations } from "next-intl";
import axiosInstance from "@/lib/axios";

interface StoryCreatorModalProps {
  onClose: () => void;
  onCreated: () => void;
}

interface PreviewFile {
  file: File;
  previewUrl: string;
  type: "image" | "video";
}

const PRIVACY_OPTIONS = [
  {
    value: "public",
    labelKey: "public",
    descriptionKey: "publicStoryDesc",
    icon: Globe,
    badgeColor: "text-blue-400",
  },
  {
    value: "followers",
    labelKey: "followersOnly",
    descriptionKey: "followersOnlyDesc",
    icon: Users,
    badgeColor: "text-purple-400",
  },
  {
    value: "closeFriends",
    labelKey: "closeFriends",
    descriptionKey: "closeFriendsStoryDesc",
    icon: Star,
    badgeColor: "text-[#00c853]",
  },
] as const;

export default function StoryCreatorModal({
  onClose,
  onCreated,
}: StoryCreatorModalProps) {
  const t = useTranslations("Common");
  const [files, setFiles] = useState<PreviewFile[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [privacy, setPrivacy] = useState<
    "public" | "followers" | "closeFriends"
  >("public");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (!selected.length) return;

    setError(null);

    const mapped: PreviewFile[] = selected.map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
      type: file.type.startsWith("video/") ? "video" : "image",
    }));

    setFiles((prev) => {
      const updated = [...prev, ...mapped];
      if (prev.length === 0) setSelectedIndex(0);
      return updated;
    });

    // Reset input so selecting the same file again still triggers onChange
    e.target.value = "";
  };

  const handleRemoveSlide = (index: number) => {
    setFiles((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      const next = prev.filter((_, idx) => idx !== index);
      if (selectedIndex >= next.length) {
        setSelectedIndex(Math.max(0, next.length - 1));
      }
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!files.length || uploading) return;

    try {
      setUploading(true);
      setError(null);

      const formData = new FormData();
      files.forEach((item) => {
        // Matches req.files in your createStory controller (e.g., upload.array("media"))
        formData.append("media", item.file);
      });
      formData.append("privacy", privacy);

      await axiosInstance.post("/stories", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      files.forEach((f) => URL.revokeObjectURL(f.previewUrl));
      onCreated();
    } catch (err: any) {
      setError(err?.response?.data?.message || t("failedToUploadStory"));
    } finally {
      setUploading(false);
    }
  };

  const activeFile = files[selectedIndex];

  return (
    <div className="fixed inset-0 z-[210] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-[440px] bg-ig-surface border border-ig-border rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-ig-border">
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="text-ig-text hover:opacity-70"
            aria-label={t("closeCreator")}
          >
            <X size={22} />
          </button>

          <h2 className="text-ig-text font-semibold text-base">
            {t("addToStory")}
          </h2>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={files.length === 0 || uploading}
            className="text-sm font-semibold text-[#0095f6] hover:text-[#1877f2] disabled:opacity-40 flex items-center gap-1.5"
          >
            {uploading && <Loader2 size={14} className="animate-spin" />}
            {uploading ? t("sharing") : t("share")}
          </button>
        </div>

        {/* Main Media Preview Area */}
        <div className="relative bg-ig-bg flex-1 min-h-[340px] flex items-center justify-center overflow-hidden">
          {activeFile ? (
            <>
              {activeFile.type === "video" ? (
                <video
                  key={activeFile.previewUrl}
                  src={activeFile.previewUrl}
                  controls
                  playsInline
                  className="w-full h-full max-h-[420px] object-contain bg-black"
                />
              ) : (
                <img
                  src={activeFile.previewUrl}
                  alt={t("preview")}
                  className="w-full h-full max-h-[420px] object-contain"
                />
              )}

              <button
                type="button"
                onClick={() => handleRemoveSlide(selectedIndex)}
                className="absolute top-3 right-3 bg-ig-surface/90 hover:bg-red-600 text-ig-text hover:text-white border border-ig-border p-2 rounded-full shadow transition-colors"
                title={t("removeSlide")}
              >
                <Trash2 size={16} />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center gap-3 text-ig-muted hover:text-ig-text p-8 transition-colors"
            >
              <div className="w-16 h-16 rounded-full bg-ig-hover border border-ig-border flex items-center justify-center">
                <ImagePlus size={30} className="text-ig-text" />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold text-ig-text">
                  {t("selectPhotosOrVideos")}
                </p>
                <p className="text-xs text-ig-muted mt-1">
                  {t("uploadMultipleSlidesDesc")}
                </p>
              </div>
            </button>
          )}

          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>

        {/* Multi-Slide Thumbnail Strip */}
        {files.length > 0 && (
          <div className="flex items-center gap-2 px-4 py-3 bg-ig-bg border-t border-ig-border overflow-x-auto">
            {files.map((item, idx) => (
              <button
                key={item.previewUrl}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`relative w-12 h-16 rounded-lg overflow-hidden shrink-0 border-2 transition-all ${
                  idx === selectedIndex
                    ? "border-[#0095f6] scale-105"
                    : "border-transparent opacity-65 hover:opacity-100"
                }`}
              >
                {item.type === "video" ? (
                  <video
                    src={item.previewUrl}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={item.previewUrl}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                )}
                <span className="absolute bottom-0.5 right-1 bg-black/60 px-1 rounded text-[10px] font-bold text-white">
                  {idx + 1}
                </span>
              </button>
            ))}

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-12 h-16 rounded-lg border border-dashed border-ig-border hover:border-ig-text flex items-center justify-center text-ig-muted hover:text-ig-text shrink-0 transition-colors"
              title={t("addMoreSlides")}
            >
              <Plus size={18} />
            </button>
          </div>
        )}

        {/* Privacy Selector */}
        <div className="p-4 bg-ig-surface border-t border-ig-border space-y-2">
          <p className="text-xs font-semibold text-ig-muted uppercase tracking-wider">
            {t("audiencePrivacy")}
          </p>

          <div className="grid grid-cols-3 gap-2">
            {PRIVACY_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const isSelected = privacy === opt.value;

              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setPrivacy(opt.value)}
                  className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl border text-center transition-all ${
                    isSelected
                      ? "bg-ig-hover border-[#0095f6] text-ig-text"
                      : "bg-transparent border-ig-border text-ig-muted hover:text-ig-text"
                  }`}
                >
                  <Icon size={18} className={opt.badgeColor} />
                  <span className="text-xs font-medium">{t(opt.labelKey)}</span>
                </button>
              );
            })}
          </div>

          {error && (
            <p className="text-xs text-red-500 text-center pt-1">{error}</p>
          )}
        </div>
      </div>
    </div>
  );
}
