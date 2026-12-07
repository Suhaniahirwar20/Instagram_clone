"use client";

import { useEffect, useState } from "react";
import useAuthStore from "@/store/authStore";
import axiosInstance from "@/lib/axios";
import { ChevronDown, UserRound } from "lucide-react";
import { toast } from "../ui/toast";
import { useTranslations } from "next-intl";

const EditProfileMain = () => {
  const t = useTranslations("Common");
  const [formData, setFormData] = useState({
    website: "",
    bio: "",
    gender: "other",
  });

  const [showSuggestions, setShowSuggestions] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  useEffect(() => {
    if (user) {
      setFormData({
        website: user.website || "",
        bio: user.bio || "",
        gender: user.gender || "other",
      });
    }
  }, [user]);

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >,
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // Save profile changes
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (isSaving) return;

    setIsSaving(true);

    try {
      const payload = {
        website: formData.website,
        bio: formData.bio,
        gender: formData.gender,
        showSuggestions,
      };

      const res = await axiosInstance.put("/profile/update", payload);

      if (!res.data.success) {
        throw new Error(res.data.message || "Profile update failed.");
      }

      // Update Zustand and localStorage with the latest user data
      setUser(res.data.user);

      toast.add({
        type: "success",
        title: t("profileUpdatedSuccessfully"),
      });
    } catch (error: any) {
      console.error("Profile update error:", error);

      toast.add({
        type: "error",
        description: t("profileUpdateFailed"),
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-ig-bg text-ig-text px-5 py-8 pb-24 sm:px-8 md:ml-[332px] xl:ml-[504px] overflow-y-auto">
      <div className="mx-auto w-full max-w-[650px]">
        <h1 className="text-xl font-bold">{t("editProfile")}</h1>

        {/* Profile photo */}
        <div className="mt-8 flex items-center justify-between rounded-2xl bg-ig-hover p-4 sm:px-5">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-14 w-14 shrink-0 overflow-hidden rounded-full bg-ig-input">
              {user?.profilePicture ? (
                <img
                  src={user.profilePicture}
                  alt={t("profilePhotoAlt")}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <UserRound size={30} className="text-ig-muted" />
                </div>
              )}
            </div>

            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">
                {user?.username || t("yourUsername")}{" "}
              </p>
              <p className="text-sm text-ig-muted">{t("changeProfilePhoto")}</p>
            </div>
          </div>

          <button
            type="button"
            className="shrink-0 rounded-lg bg-ig-blue px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            {t("changePhoto")}
          </button>
        </div>

        {/* Form */}
        <form className="mt-8 space-y-6" onSubmit={handleSubmit}>
          <div>
            <label className="mb-2 block text-sm font-semibold">
              {t("website")}
            </label>
            <input
              name="website"
              value={formData.website}
              onChange={handleChange}
              placeholder={t("website")}
              className="w-full rounded-xl border border-ig-border bg-ig-surface px-4 py-3 text-sm outline-none focus:border-ig-muted"
            />
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-sm font-semibold">{t("bio")}</label>
              <span className="text-xs text-ig-muted">
                {formData.bio.length}/150
              </span>
            </div>

            <textarea
              name="bio"
              value={formData.bio}
              onChange={handleChange}
              maxLength={150}
              rows={4}
              placeholder={t("bioPlaceholder")}
              className="w-full resize-none rounded-xl border border-ig-border bg-ig-surface px-4 py-3 text-sm outline-none focus:border-ig-muted"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold">
              {t("gender")}
            </label>

            <div className="relative">
              <select
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                className="w-full appearance-none rounded-xl border border-ig-border bg-ig-surface px-4 py-3 pr-10 text-sm outline-none focus:border-ig-muted"
              >
                <option value="other">{t("preferNotToSay")}</option>
                <option value="female">{t("female")}</option>
                <option value="male">{t("male")}</option>
              </select>

              <ChevronDown
                size={17}
                className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ig-muted"
              />
            </div>

            <p className="mt-2 text-sm text-ig-muted">
              {t("genderPrivacyNote")}
            </p>
          </div>

          {/* AI profile suggestion */}
          {/* Account Suggestions */}
<div className="rounded-2xl border border-ig-border p-5">
  <div className="flex items-center justify-between gap-4">
    <div className="min-w-0">
      <p className="text-base font-medium">
        {t("accountSuggestionsTitle")}
      </p>

      <p className="mt-1 text-sm leading-5 text-ig-muted">
        {t("accountSuggestionsDescription")}
      </p>
    </div>

    {/* Toggle */}
    <button
      type="button"
      onClick={() => setShowSuggestions((prev) => !prev)}
      className={`relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
        showSuggestions ? "bg-[#0095f6]" : "bg-neutral-500"
      }`}
      aria-label={t("toggleAccountSuggestions")}
      aria-pressed={showSuggestions}
    >
      <span
        className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
          showSuggestions ? "translate-x-5" : "translate-x-0"
        }`}
      />
    </button>
  </div>
</div>

{/* Submit Button */}
<div className="pb-8 pt-2">
  <button
    type="submit"
    disabled={isSaving}
    className="w-full rounded-xl bg-[#0095f6] px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-[#1877f2] disabled:cursor-not-allowed disabled:opacity-60"
  >
    {isSaving ? t("saving") : t("submit")}
  </button>
</div>
        </form>
      </div>
    </main>
  );
};

export default EditProfileMain;
