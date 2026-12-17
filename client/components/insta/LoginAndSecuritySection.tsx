"use client";

import { useEffect, useState } from "react";
import {
  ChevronRight,
  ChevronLeft,
  KeyRound,
  ShieldCheck,
  Smartphone,
  MailCheck,
  Mail,
  Phone,
  X,
  Laptop,
  LogOut,
} from "lucide-react";
import { useTranslations } from "next-intl";
import useAuthStore from "@/store/authStore";
import axiosInstance from "@/lib/axios";
import { toast } from "../ui/toast";
import PhoneOtpVerificationScreen from "./PhoneOtpVerificationScreen";

const LoginAndSecuritySection = () => {
  const t = useTranslations("Common");
  const user = useAuthStore((state: any) => state.user);
  const setUser = useAuthStore((state: any) => state.setUser);

  const [activeModal, setActiveModal] = useState<
    | "contactInfo"
    | "password"
    | "twoFactor"
    | "passkey"
    | "sessions"
    | "alerts"
    | null
  >(null);

  // Contact Info & Phone OTP Flow State
  const [contactSubView, setContactSubView] = useState<
    "list" | "chooseType" | "addEmail" | "addPhone"
  >("list");
  const [contactInput, setContactInput] = useState("");
  const [savingContact, setSavingContact] = useState(false);

  const [showPhoneOtpScreen, setShowPhoneOtpScreen] = useState(false);

  // Password form state
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);

  // Two-factor & alerts state
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [loginAlertsEnabled, setLoginAlertsEnabled] = useState(true);

  // Active login sessions
  const [sessions, setSessions] = useState([
    {
      id: "1",
      device: "Windows PC · Chrome",
      location: "Bhopal, India",
      statusKey: "thisDevice" as const,
      isCurrent: true,
    },
    {
      id: "2",
      device: "Android Phone · Instagram App",
      location: "Sehore, India",
      statusKey: "activeTwoHoursAgo" as const,
      isCurrent: false,
    },
  ]);

  // Fetch latest user contact info from your backend
  useEffect(() => {
    const fetchContactInfo = async () => {
      try {
        const res = await axiosInstance.get("/auth/me");

        if (res.data.success && res.data.user) {
          setUser(res.data.user);
        }
      } catch (error) {
        console.error("Failed to fetch contact information:", error);
      }
    };

    fetchContactInfo();
  }, [setUser]);

  const openContactModal = () => {
    setContactSubView("list");
    setContactInput("");
    setActiveModal("contactInfo");
  };

  // Email update handler (verification required)
  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactInput.trim()) return;

    toast.add({
      type: "info",
      title: t("verificationRequired"),
      description: t("emailVerificationRequiredDesc"),
    });
  };

  const handleRequestPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();

    const trimmedPhone = contactInput.replace(/[\s()-]/g, "");

    if (!/^\+[1-9]\d{7,14}$/.test(trimmedPhone)) {
      toast.add({
        type: "error",
        description: t("enterValidMobileWithCode"),
      });
      return;
    }

    try {
      setSavingContact(true);

      await axiosInstance.post("/contact/request-phone-otp", {
        phoneNumber: trimmedPhone,
      });

      setContactInput(trimmedPhone);
      setActiveModal(null);
      setShowPhoneOtpScreen(true);

      toast.add({
        type: "success",
        title: t("verificationCodeSent"),
      });
    } catch (err: any) {
      toast.add({
        type: "error",
        description:
          err.response?.data?.message || t("failedToSendVerificationSms"),
      });
    } finally {
      setSavingContact(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.add({
        type: "error",
        description: t("newPasswordsDoNotMatch"),
      });
      return;
    }

    try {
      setSavingPassword(true);
      await axiosInstance.put("/auth/change-password", {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
      });

      toast.add({
        type: "success",
        title: t("passwordUpdatedSuccessfully"),
      });
      setPasswords({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
      setActiveModal(null);
    } catch (err: any) {
      toast.add({
        type: "error",
        description: err.response?.data?.message || t("failedToUpdatePassword"),
      });
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogoutDevice = (id: string) => {
    setSessions((prev) => prev.filter((item) => item.id !== id));
    toast.add({
      type: "success",
      title: t("loggedOutOfDevice"),
    });
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-[22px] font-bold text-ig-text">
          {t("loginAndSecurity")}
        </h2>
        <p className="mt-1 text-[14px] text-ig-muted">
          {t("loginAndSecurityDesc")}
        </p>
      </div>

      {/* Group 1: Login & Recovery */}
      <div>
        <h3 className="mb-3 text-[15px] font-semibold text-ig-text">
          {t("loginAndRecovery")}
        </h3>
        <p className="mb-3 text-[13px] text-ig-muted">
          {t("loginAndSecurityDesc")}
        </p>

        <div className="overflow-hidden rounded-2xl border border-ig-border bg-ig-surface divide-y divide-ig-border">
          {/* Contact Info */}
          <button
            type="button"
            onClick={openContactModal}
            className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:bg-ig-hover"
          >
            <div className="flex items-center gap-3.5">
              <MailCheck size={20} className="shrink-0 text-ig-text" />
              <div>
                <p className="text-[14px] font-semibold text-ig-text">
                  {t("contactInfo")}
                </p>
                <p className="mt-0.5 text-[12px] text-ig-muted">
                  {t("contactInfoDesc")}
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-ig-muted" />
          </button>

          {/* Change Password */}
          <button
            type="button"
            onClick={() => setActiveModal("password")}
            className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:bg-ig-hover"
          >
            <div className="flex items-center gap-3.5">
              <KeyRound size={20} className="shrink-0 text-ig-text" />
              <div>
                <p className="text-[14px] font-semibold text-ig-text">
                  {t("changePassword")}
                </p>
                <p className="mt-0.5 text-[12px] text-ig-muted">
                  {t("changePasswordDesc")}
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-ig-muted" />
          </button>

          {/* Two-factor authentication */}
          <button
            type="button"
            onClick={() => setActiveModal("twoFactor")}
            className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:bg-ig-hover"
          >
            <div className="flex items-center gap-3.5">
              <ShieldCheck size={20} className="shrink-0 text-ig-text" />
              <div>
                <p className="text-[14px] font-semibold text-ig-text">
                  {t("twoFactorAuth")}
                </p>
                <p className="mt-0.5 text-[12px] text-ig-muted">
                  {twoFactorEnabled
                    ? t("twoFactorEnabledDesc")
                    : t("twoFactorRecommendedDesc")}
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-ig-muted" />
          </button>

          {/* Passkey */}
          <button
            type="button"
            onClick={() => setActiveModal("passkey")}
            className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:bg-ig-hover"
          >
            <div className="flex items-center gap-3.5">
              <KeyRound size={20} className="shrink-0 text-ig-text" />
              <div>
                <p className="text-[14px] font-semibold text-ig-text">
                  {t("passkey")}
                </p>
                <p className="mt-0.5 text-[12px] text-ig-muted">
                  {t("passkeyDesc")}
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-ig-muted" />
          </button>
        </div>
      </div>

      {/* Group 2: Security Checks */}
      <div>
        <h3 className="mb-1 text-[15px] font-semibold text-ig-text">
          {t("securityChecks")}
        </h3>
        <p className="mb-3 text-[13px] text-ig-muted">
          {t("securityChecksDesc")}
        </p>

        <div className="overflow-hidden rounded-2xl border border-ig-border bg-ig-surface divide-y divide-ig-border">
          {/* Where you're logged in */}
          <button
            type="button"
            onClick={() => setActiveModal("sessions")}
            className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:bg-ig-hover"
          >
            <div className="flex items-center gap-3.5">
              <Smartphone size={20} className="shrink-0 text-ig-text" />
              <div>
                <p className="text-[14px] font-semibold text-ig-text">
                  {t("whereYoureLoggedIn")}
                </p>
                <p className="mt-0.5 text-[12px] text-ig-muted">
                  {t("activeSessionsCount", { count: sessions.length })}
                </p>
              </div>
            </div>
            <ChevronRight size={18} className="shrink-0 text-ig-muted" />
          </button>

          {/* Recent emails */}
          <div className="flex items-center justify-between gap-4 px-4 py-4">
            <div className="flex items-center gap-3.5">
              <MailCheck size={20} className="shrink-0 text-ig-text" />
              <div>
                <p className="text-[14px] font-semibold text-ig-text">
                  {t("emailsFromMeta")}
                </p>
                <p className="mt-0.5 text-[12px] text-ig-muted">
                  {t("emailsFromMetaDesc")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Contact Info */}
      {activeModal === "contactInfo" && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-[540px] rounded-[28px] border border-gray-200 bg-white p-6 sm:p-7 text-gray-900 shadow-2xl dark:border-neutral-800 dark:bg-[#262626] dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Top Navigation Bar (< Back and X Close) */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  if (
                    contactSubView === "addEmail" ||
                    contactSubView === "addPhone"
                  ) {
                    setContactSubView("chooseType");
                  } else if (contactSubView === "chooseType") {
                    setContactSubView("list");
                  } else {
                    setActiveModal(null);
                  }
                }}
                aria-label={t("back")}
                className="-ml-2 rounded-full p-2 text-gray-900 transition-colors hover:bg-gray-100 dark:text-white dark:hover:bg-neutral-800"
              >
                <ChevronLeft size={22} strokeWidth={2} />
              </button>

              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label={t("close")}
                className="-mr-2 rounded-full p-2 text-gray-900 transition-colors hover:bg-gray-100 dark:text-white dark:hover:bg-neutral-800"
              >
                <X size={22} strokeWidth={2} />
              </button>
            </div>

            {/* VIEW 1: Main Contact Info List */}
            {contactSubView === "list" && (
              <div className="mt-3 pb-4">
                <h3 className="text-[22px] font-bold tracking-tight text-gray-900 dark:text-white">
                  {t("contactInfo")}
                </h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-gray-600 dark:text-neutral-400">
                  {t("contactInfoModalDesc")}
                </p>

                {/* Stacked Email & Phone Card */}
                <div className="mt-5 overflow-hidden rounded-2xl border border-gray-200 bg-white divide-y divide-gray-200 dark:border-neutral-700 dark:bg-[#1C1C1C] dark:divide-neutral-700">
                  {/* Email Row */}
                  <button
                    type="button"
                    onClick={() => {
                      setContactInput(user?.email || "");
                      setContactSubView("addEmail");
                    }}
                    className="flex w-full items-center justify-between gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-neutral-800"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Mail
                        size={20}
                        strokeWidth={1.8}
                        className="shrink-0 text-gray-900 dark:text-white"
                      />
                      <span className="truncate text-[14px] font-medium text-gray-900 dark:text-white">
                        {user?.email || t("noEmailAdded")}
                      </span>
                    </div>
                    <ChevronRight
                      size={18}
                      className="shrink-0 text-gray-400 dark:text-neutral-500"
                    />
                  </button>

                  {/* Phone Row — uses user?.phoneNumber from your backend */}
                  <button
                    type="button"
                    onClick={() => {
                      setContactInput(user?.phoneNumber || "");
                      setContactSubView("addPhone");
                    }}
                    className="flex w-full items-center justify-between gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-gray-50 dark:hover:bg-neutral-800"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Smartphone
                        size={20}
                        strokeWidth={1.8}
                        className="shrink-0 text-gray-900 dark:text-white"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-medium text-gray-900 dark:text-white">
                          {user?.phoneNumber || t("noPhoneAdded")}
                        </p>
                        {user?.phoneNumber && (
                          <p className="mt-0.5 text-[12px] font-medium text-[#B4690E] dark:text-[#F59E0B]">
                            {t("usedForLimitedPurposes")}
                          </p>
                        )}
                      </div>
                    </div>
                    <ChevronRight
                      size={18}
                      className="shrink-0 text-gray-400 dark:text-neutral-500"
                    />
                  </button>
                </div>

                {/* See notification preferences link */}
                <div className="mt-3.5">
                  <button
                    type="button"
                    onClick={() => setActiveModal("alerts")}
                    className="text-[13px] font-semibold text-[#0064E0] hover:underline dark:text-[#4599FF]"
                  >
                    {t("seeNotificationPreferences")}
                  </button>
                </div>

                {/* Add new contact info button card */}
                <button
                  type="button"
                  onClick={() => setContactSubView("chooseType")}
                  className="mt-5 flex w-full items-center justify-between rounded-2xl border border-gray-200 bg-white px-4 py-4 text-left text-[14px] font-semibold text-[#0064E0] transition-colors hover:bg-gray-50 dark:border-neutral-700 dark:bg-[#1C1C1C] dark:text-[#4599FF] dark:hover:bg-neutral-800"
                >
                  <span>{t("addNewContactInfo")}</span>
                </button>
              </div>
            )}

            {/* VIEW 2: Choose Email or Mobile Number */}
            {contactSubView === "chooseType" && (
              <div className="mt-3 pb-4">
                <h3 className="text-[22px] font-bold text-gray-900 dark:text-white">
                  {t("addNewContactInfo")}
                </h3>
                <p className="mt-1.5 text-[14px] text-gray-600 dark:text-neutral-400">
                  {t("addNewContactInfoDesc")}
                </p>

                <div className="mt-5 overflow-hidden rounded-2xl border border-gray-200 bg-white divide-y divide-gray-200 dark:border-neutral-700 dark:bg-[#1C1C1C] dark:divide-neutral-700">
                  <button
                    type="button"
                    onClick={() => {
                      setContactInput("");
                      setContactSubView("addPhone");
                    }}
                    className="flex w-full items-center justify-between px-4 py-4 text-left transition-colors hover:bg-gray-50 dark:hover:bg-neutral-800"
                  >
                    <div className="flex items-center gap-3.5">
                      <Phone
                        size={20}
                        className="text-gray-900 dark:text-white"
                      />
                      <span className="text-[14px] font-semibold">
                        {t("addMobileNumber")}
                      </span>
                    </div>
                    <ChevronRight
                      size={18}
                      className="text-gray-400 dark:text-neutral-500"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setContactInput("");
                      setContactSubView("addEmail");
                    }}
                    className="flex w-full items-center justify-between px-4 py-4 text-left transition-colors hover:bg-gray-50 dark:hover:bg-neutral-800"
                  >
                    <div className="flex items-center gap-3.5">
                      <Mail
                        size={20}
                        className="text-gray-900 dark:text-white"
                      />
                      <span className="text-[14px] font-semibold">
                        {t("addEmailAddress")}
                      </span>
                    </div>
                    <ChevronRight
                      size={18}
                      className="text-gray-400 dark:text-neutral-500"
                    />
                  </button>
                </div>
              </div>
            )}

            {/* VIEW 3: Add / Edit Email Form */}
            {contactSubView === "addEmail" && (
              <form onSubmit={handleSaveEmail} className="mt-3 pb-2 space-y-4">
                <div>
                  <h3 className="text-[22px] font-bold text-gray-900 dark:text-white">
                    {t("addEmailAddress")}
                  </h3>
                  <p className="mt-1.5 text-[14px] text-gray-600 dark:text-neutral-400">
                    {t("addEmailAddressDesc")}
                  </p>
                </div>

                <input
                  type="email"
                  required
                  placeholder={t("enterEmailAddressPlaceholder")}
                  value={contactInput}
                  onChange={(e) => setContactInput(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3.5 text-sm text-gray-900 outline-none focus:border-[#0064E0] dark:border-neutral-700 dark:bg-[#1C1C1C] dark:text-white"
                />

                <button
                  type="submit"
                  disabled={savingContact}
                  className="w-full rounded-full bg-[#0064E0] py-3 text-sm font-semibold text-white transition hover:bg-[#0054BD] disabled:opacity-50"
                >
                  {savingContact ? t("saving") : t("next")}
                </button>
              </form>
            )}

            {/* VIEW 4: Add / Edit Phone Form -> Opens PhoneOtpVerificationScreen */}
            {contactSubView === "addPhone" && (
              <form
                onSubmit={handleRequestPhoneOtp}
                className="mt-3 pb-2 space-y-4"
              >
                <div>
                  <h3 className="text-[22px] font-bold text-gray-900 dark:text-white">
                    {t("addMobileNumber")}
                  </h3>
                  <p className="mt-1.5 text-[14px] text-gray-600 dark:text-neutral-400">
                    {t("addMobileNumberDesc")}
                  </p>
                </div>

                <input
                  type="tel"
                  required
                  placeholder="+91 9691388794"
                  value={contactInput}
                  onChange={(e) => setContactInput(e.target.value)}
                  className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3.5 text-sm text-gray-900 outline-none focus:border-[#0064E0] dark:border-neutral-700 dark:bg-[#1C1C1C] dark:text-white"
                />

                <button
                  type="submit"
                  disabled={savingContact || !contactInput.trim()}
                  className="w-full rounded-full bg-[#0064E0] py-3 text-sm font-semibold text-white transition hover:bg-[#0054BD] disabled:opacity-50"
                >
                  {savingContact ? t("sendingCode") : t("next")}
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {showPhoneOtpScreen && (
        <PhoneOtpVerificationScreen
          phoneNumber={contactInput}
          onBack={() => {
            setShowPhoneOtpScreen(false);
            setContactSubView("addPhone");
            setActiveModal("contactInfo");
          }}
          onClose={() => {
            setShowPhoneOtpScreen(false);
            setContactInput("");
          }}
          onVerified={() => {
            setShowPhoneOtpScreen(false);
            setContactInput("");
            setContactSubView("list");
            setActiveModal("contactInfo");
          }}
        />
      )}

      {/* Modal: Change Password */}
      {activeModal === "password" && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-gray-900 shadow-2xl dark:border-neutral-800 dark:bg-[#262626] dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">{t("changePassword")}</h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label={t("close")}
                className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-1.5 text-xs text-gray-600 dark:text-neutral-400">
              {t("passwordRequirementsDesc")}
            </p>

            <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-3.5">
              <input
                type="password"
                required
                placeholder={t("currentPassword")}
                value={passwords.currentPassword}
                onChange={(e) =>
                  setPasswords({
                    ...passwords,
                    currentPassword: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[#0095F6] dark:border-neutral-700 dark:bg-[#1C1C1C] dark:text-white"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder={t("newPassword")}
                value={passwords.newPassword}
                onChange={(e) =>
                  setPasswords({ ...passwords, newPassword: e.target.value })
                }
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[#0095F6] dark:border-neutral-700 dark:bg-[#1C1C1C] dark:text-white"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder={t("retypeNewPassword")}
                value={passwords.confirmPassword}
                onChange={(e) =>
                  setPasswords({
                    ...passwords,
                    confirmPassword: e.target.value,
                  })
                }
                className="w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 outline-none focus:border-[#0095F6] dark:border-neutral-700 dark:bg-[#1C1C1C] dark:text-white"
              />

              <button
                type="submit"
                disabled={savingPassword}
                className="mt-2 w-full rounded-full bg-[#0064E0] py-2.5 text-sm font-semibold text-white transition hover:bg-[#0054BD] disabled:opacity-50"
              >
                {savingPassword ? t("updating") : t("changePassword")}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Two-Factor Authentication */}
      {activeModal === "twoFactor" && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-gray-900 shadow-2xl dark:border-neutral-800 dark:bg-[#262626] dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">{t("twoFactorAuth")}</h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label={t("close")}
                className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              >
                <X size={18} />
              </button>
            </div>

            <p className="mt-2 text-sm text-gray-600 dark:text-neutral-400">
              {t("twoFactorModalDesc")}
            </p>

            <div className="mt-5 flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-neutral-700 dark:bg-[#1C1C1C]">
              <div>
                <p className="text-sm font-semibold">{t("emailSmsOtp")}</p>
                <p className="text-xs text-gray-600 dark:text-neutral-400">
                  {t("sendLoginCodesTo", {
                    destination: user?.email || t("yourRegisteredEmail"),
                  })}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={twoFactorEnabled}
                onClick={() => {
                  setTwoFactorEnabled(!twoFactorEnabled);
                  toast.add({
                    type: "success",
                    title: !twoFactorEnabled
                      ? t("twoFactorEnabledToast")
                      : t("twoFactorDisabledToast"),
                  });
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  twoFactorEnabled ? "bg-[#0064E0]" : "bg-neutral-500/40"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    twoFactorEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Where you're logged in */}
      {activeModal === "sessions" && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-gray-900 shadow-2xl dark:border-neutral-800 dark:bg-[#262626] dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">{t("whereYoureLoggedIn")}</h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label={t("close")}
                className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3.5 dark:border-neutral-700 dark:bg-[#1C1C1C]"
                >
                  <div className="flex items-center gap-3">
                    <Laptop
                      size={20}
                      className="shrink-0 text-gray-500 dark:text-neutral-400"
                    />
                    <div>
                      <p className="text-sm font-semibold">{session.device}</p>
                      <p className="text-xs text-gray-600 dark:text-neutral-400">
                        {session.location} ·{" "}
                        <span
                          className={
                            session.isCurrent
                              ? "font-medium text-emerald-500"
                              : ""
                          }
                        >
                          {t(session.statusKey)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {!session.isCurrent && (
                    <button
                      type="button"
                      onClick={() => handleLogoutDevice(session.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-500 hover:bg-red-500/10"
                    >
                      <LogOut size={14} />
                      <span>{t("logOut")}</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Login Alerts */}
      {activeModal === "alerts" && (
        <div
          className="fixed inset-0 z-[140] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onClick={() => setActiveModal(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-gray-900 shadow-2xl dark:border-neutral-800 dark:bg-[#262626] dark:text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold">{t("loginAlerts")}</h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label={t("close")}
                className="rounded-full p-1.5 text-gray-500 hover:bg-gray-100 dark:text-neutral-400 dark:hover:bg-neutral-800"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 p-4 dark:border-neutral-700 dark:bg-[#1C1C1C]">
              <div>
                <p className="text-sm font-semibold">{t("emailInAppAlerts")}</p>
                <p className="text-xs text-gray-600 dark:text-neutral-400">
                  {t("emailInAppAlertsDesc")}
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={loginAlertsEnabled}
                onClick={() => setLoginAlertsEnabled(!loginAlertsEnabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  loginAlertsEnabled ? "bg-[#0064E0]" : "bg-neutral-500/40"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    loginAlertsEnabled ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginAndSecuritySection;
