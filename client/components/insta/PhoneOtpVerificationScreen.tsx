"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, X, Smartphone } from "lucide-react";
import { useTranslations } from "next-intl";
import axiosInstance from "@/lib/axios";
import useAuthStore from "@/store/authStore";
import { toast } from "../ui/toast";

interface PhoneOtpVerificationScreenProps {
  phoneNumber: string;
  onBack: () => void;
  onClose: () => void;
  onVerified: (updatedUser?: any) => void;
}

const PhoneOtpVerificationScreen = ({
  phoneNumber,
  onBack,
  onClose,
  onVerified,
}: PhoneOtpVerificationScreenProps) => {
  const t = useTranslations("Common");
  const setUser = useAuthStore((state: any) => state.setUser);

  const [otpDigits, setOtpDigits] = useState<string[]>(Array(6).fill(""));
  const [resendSeconds, setResendSeconds] = useState(60);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (resendSeconds <= 0) return;

    const timer = setTimeout(() => {
      setResendSeconds((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendSeconds]);

  const handleChangeDigit = (index: number, value: string) => {
    const clean = value.replace(/\D/g, "");
    if (!clean) {
      const updated = [...otpDigits];
      updated[index] = "";
      setOtpDigits(updated);
      return;
    }

    const chars = clean.slice(0, 6 - index).split("");
    const updated = [...otpDigits];
    chars.forEach((char, i) => {
      updated[index + i] = char;
    });
    setOtpDigits(updated);
    setError("");

    const nextIndex = Math.min(index + chars.length, 5);
    inputRefs.current[nextIndex]?.focus();
  };

  const handleKeyDown = (
    index: number,
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (e.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;

    const updated = Array(6).fill("");
    pasted.split("").forEach((char, i) => {
      updated[i] = char;
    });
    setOtpDigits(updated);
    setError("");

    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  };

  const otpCode = otpDigits.join("");

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otpCode.length !== 6 || verifying) return;

    try {
      setVerifying(true);
      setError("");

      const res = await axiosInstance.post("/contact/verify-phone-otp", {
        phoneNumber,
        otp: otpCode,
      });

      if (res.data?.user) {
        setUser(res.data.user);
      }

      toast.add({
        type: "success",
        title: t("mobileVerifiedAndSaved"),
      });

      onVerified(res.data?.user);
    } catch (err: any) {
      setError(err.response?.data?.message || t("invalidOrExpiredCode"));
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (resendSeconds > 0 || resending) return;

    try {
      setResending(true);
      setError("");

      await axiosInstance.post("/contact/request-phone-otp", {
        phoneNumber,
      });

      setOtpDigits(Array(6).fill(""));
      setResendSeconds(60);
      inputRefs.current[0]?.focus();

      toast.add({
        type: "success",
        title: t("newVerificationCodeSent"),
      });
    } catch (err: any) {
      setError(err.response?.data?.message || t("failedToResendSmsCode"));
    } finally {
      setResending(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] rounded-[28px] border border-gray-200 bg-white p-6 sm:p-7 text-gray-900 shadow-2xl dark:border-neutral-800 dark:bg-[#262626] dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar (< Back and X Close) */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            aria-label={t("back")}
            className="-ml-2 rounded-full p-2 text-gray-900 transition-colors hover:bg-gray-100 dark:text-white dark:hover:bg-neutral-800"
          >
            <ChevronLeft size={22} strokeWidth={2} />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="-mr-2 rounded-full p-2 text-gray-900 transition-colors hover:bg-gray-100 dark:text-white dark:hover:bg-neutral-800"
          >
            <X size={22} strokeWidth={2} />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleVerify} className="mt-3 pb-2">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-[#0064E0] dark:bg-blue-500/15 dark:text-[#4599FF]">
            <Smartphone size={24} />
          </div>

          <h3 className="text-[22px] font-bold tracking-tight text-gray-900 dark:text-white">
            {t("enterConfirmationCode")}
          </h3>

          <p className="mt-1.5 text-[14px] leading-relaxed text-gray-600 dark:text-neutral-400">
            {t.rich("enterConfirmationCodeDesc", {
              phoneNumber,
              span: (chunks) => (
                <span className="font-semibold text-gray-900 dark:text-white">
                  {chunks}
                </span>
              ),
            })}
          </p>

          {/* 6-Digit OTP Input Boxes */}
          <div className="mt-6 flex items-center justify-between gap-2 sm:gap-3">
            {otpDigits.map((digit, idx) => (
              <input
                key={idx}
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={1}
                value={digit}
                onChange={(e) => handleChangeDigit(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(idx, e)}
                onPaste={handlePaste}
                className="h-12 w-11 sm:h-14 sm:w-12 rounded-xl border border-gray-300 bg-[#FAFAFA] text-center text-lg font-bold text-gray-900 outline-none transition-colors focus:border-[#0064E0] focus:bg-white dark:border-neutral-700 dark:bg-[#1C1C1C] dark:text-white dark:focus:border-[#4599FF]"
              />
            ))}
          </div>

          {/* Error Feedback */}
          {error && (
            <p className="mt-3 text-[13px] font-medium text-red-500">{error}</p>
          )}

          {/* Resend Code Row */}
          <div className="mt-5 flex items-center justify-between text-[13px]">
            <span className="text-gray-600 dark:text-neutral-400">
              {t("didntGetACode")}
            </span>

            <button
              type="button"
              onClick={handleResend}
              disabled={resendSeconds > 0 || resending}
              className="font-semibold text-[#0064E0] hover:underline disabled:cursor-not-allowed disabled:opacity-50 dark:text-[#4599FF]"
            >
              {resending
                ? t("sendingCode")
                : resendSeconds > 0
                  ? t("resendInSeconds", { seconds: resendSeconds })
                  : t("resendSms")}
            </button>
          </div>

          {/* Confirm Button */}
          <button
            type="submit"
            disabled={otpCode.length !== 6 || verifying}
            className="mt-6 w-full rounded-full bg-[#0064E0] py-3 text-sm font-semibold text-white transition hover:bg-[#0054BD] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {verifying ? t("verifying") : t("confirm")}
          </button>
        </form>
      </div>
    </div>
  );
};

export default PhoneOtpVerificationScreen;
