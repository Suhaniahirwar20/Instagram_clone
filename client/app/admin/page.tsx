"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import axiosInstance from "@/lib/axios";
import useAuthStore from "@/store/authStore";
import { useTranslations } from "next-intl";
import { useTheme } from "@/lib/theme-context";
import {
  Activity,
  BadgeCheck,
  Bell,
  ChevronDown,
  CircleHelp,
  FileText,
  Flag,
  Image,
  Languages,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Users,
} from "lucide-react";

import OverviewSection from "@/components/insta/admin/OverviewSection";
import AdminDataTable from "@/components/insta/admin/AdminDataTable";
import RecordModal from "@/components/insta/admin/RecordModal";
import InstaBrandIcon from "@/components/insta/admin/InstaBrandIcon";
import {
  OverviewData,
  PaginationState,
  Section,
  SECTION_ENDPOINTS,
} from "@/components/insta/admin/types";

const NAV_ITEMS: { name: Section; icon: typeof LayoutDashboard }[] = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Users", icon: Users },
  { name: "Posts", icon: Image },
  { name: "Stories", icon: Sparkles },
  { name: "Comments", icon: MessageCircle },
  { name: "Subscriptions", icon: BadgeCheck },
  { name: "Reports", icon: Flag },
  { name: "Scheduled posts", icon: Activity },
  { name: "Audit logs", icon: FileText },
];

const getInitials = (name?: string) => {
  if (!name) return "U";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
};

export default function AdminPage() {
  const router = useRouter();
  const t = useTranslations("Admin");
  const currentUser = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const [lang, setLang] = useState("en");
  const [section, setSection] = useState<Section>("Overview");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [extraFilter, setExtraFilter] = useState("");
  const [thirdFilter, setThirdFilter] = useState("");
  const [fourthFilter, setFourthFilter] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [rows, setRows] = useState<any[]>([]);
  const [statusCounts, setStatusCounts] = useState<Record<string, number>>({});
  const [pagination, setPagination] = useState<PaginationState>({
    page: 1,
    limit: 10,
    total: 0,
    pages: 1,
  });

  const [modalMode, setModalMode] = useState<
    "create" | "edit" | "delete" | null
  >(null);
  const [selectedRow, setSelectedRow] = useState<any>(null);
  const [saving, setSaving] = useState(false);

  const { theme, toggle } = useTheme();
  const [toast, setToast] = useState("");

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        profileMenuRef.current &&
        !profileMenuRef.current.contains(e.target as Node)
      ) {
        setProfileMenuOpen(false);
      }
    };
    if (profileMenuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [profileMenuOpen]);

  useEffect(() => {
    setLang(document.documentElement.lang || "en");
  }, []);

  // Debounce keyword search by 350ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(""), 2600);
  };

  const changeLanguage = (value: string) => {
    setLang(value);
    document.cookie = `NEXT_LOCALE=${value}; path=/; max-age=31536000; SameSite=Lax`;
    document.documentElement.lang = value;
    router.refresh();
  };

  const fetchOverview = useCallback(async () => {
    // 1. If a normal user visits /admin, immediately send them to Home
    if (
      currentUser &&
      currentUser.role !== "ADMIN" &&
      currentUser.role !== "admin"
    ) {
      window.location.replace("/");
      return;
    }

    try {
      setLoading(true);
      setErrorMsg("");
      const res = await axiosInstance.get("/admin/overview");
      setOverview(res.data.data);
      setAuthorized(true);
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 401) {
          window.location.replace("/login");
          return;
        }
        if (err.response?.status === 403) {
          window.location.replace("/");
          return;
        }
      }
      setErrorMsg(t("Unable to load dashboard data"));
    } finally {
      setLoading(false);
    }
  }, [currentUser, t]);

  const fetchSectionData = useCallback(async () => {
    if (section === "Overview") return;
    try {
      setLoading(true);
      setErrorMsg("");
      const params: Record<string, string | number> = {
        page,
        limit: 10,
        sort: sortBy,
        direction: sortDir,
      };
      if (debouncedQuery.trim()) params.q = debouncedQuery.trim();
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      if (section === "Users") {
        if (statusFilter) params.status = statusFilter;
        if (extraFilter === "verified") params.verified = "true";
        if (extraFilter === "unverified") params.verified = "false";
        if (thirdFilter) params.plan = thirdFilter;
        if (fourthFilter) params.activity = fourthFilter;
      } else if (section === "Posts") {
        if (statusFilter) params.status = statusFilter;
        if (extraFilter) params.visibility = extraFilter;
      } else if (section === "Stories") {
        if (statusFilter) params.status = statusFilter;
        if (extraFilter) params.privacy = extraFilter;
      } else if (section === "Comments") {
        if (statusFilter) params.status = statusFilter;
      } else if (section === "Subscriptions") {
        if (statusFilter) params.status = statusFilter;
        if (extraFilter) params.plan = extraFilter;
      } else if (section === "Reports") {
        if (statusFilter) params.status = statusFilter;
        if (extraFilter) params.targetType = extraFilter;
      } else if (section === "Scheduled posts") {
        if (statusFilter) params.status = statusFilter;
      } else if (section === "Audit logs") {
        if (statusFilter) params.action = statusFilter;
        if (extraFilter) params.entity = extraFilter;
      }

      const res = await axiosInstance.get(SECTION_ENDPOINTS[section], {
        params,
      });
      setRows(res.data.data || []);
      setStatusCounts(res.data.statusCounts || {});
      setPagination(
        res.data.pagination || { page: 1, limit: 10, total: 0, pages: 1 },
      );
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 401) {
          window.location.replace("/login");
          return;
        }
        if (err.response?.status === 403) {
          window.location.replace("/");
          return;
        }
      }
      setErrorMsg(t("Unable to load records"));
    } finally {
      setLoading(false);
    }
  }, [
    section,
    page,
    sortBy,
    sortDir,
    debouncedQuery,
    statusFilter,
    extraFilter,
    thirdFilter,
    fourthFilter,
    startDate,
    endDate,
    t,
  ]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (authorized && section !== "Overview") {
      fetchSectionData();
    }
  }, [authorized, section, fetchSectionData]);

  const resetFilters = () => {
    setQuery("");
    setDebouncedQuery("");
    setStatusFilter("");
    setExtraFilter("");
    setThirdFilter("");
    setFourthFilter("");
    setStartDate("");
    setEndDate("");
    setSortBy(section === "Scheduled posts" ? "scheduledAt" : "createdAt");
    setSortDir("desc");
    setPage(1);
  };

  const switchSection = (next: Section) => {
    setSection(next);
    setPage(1);
    setQuery("");
    setDebouncedQuery("");
    setStatusFilter("");
    setExtraFilter("");
    setThirdFilter("");
    setFourthFilter("");
    setStartDate("");
    setEndDate("");
    setSortBy(next === "Scheduled posts" ? "scheduledAt" : "createdAt");
    setSortDir("desc");
  };

  const handleSignOut = async () => {
    try {
      await axiosInstance.post("/auth/logout");
    } catch {
      // ignore logout error
    }
    logout();
    window.location.assign("/login");
  };

  const handleDelete = async () => {
    if (!selectedRow || section === "Overview") return;
    try {
      setSaving(true);
      await axiosInstance.delete(
        `${SECTION_ENDPOINTS[section]}/${selectedRow._id}`,
      );
      setModalMode(null);
      setSelectedRow(null);
      notify(
        section === "Scheduled posts"
          ? t("Scheduled post cancelled")
          : t("Record deleted"),
      );

      fetchSectionData();
      fetchOverview();
    } catch (err) {
      notify(
        axios.isAxiosError(err)
          ? err.response?.data?.message || t("Action failed")
          : t("Action failed"),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (section === "Overview") return;
    const fd = new FormData(e.currentTarget);

    try {
      setSaving(true);
      if (modalMode === "create") {
        if (section === "Users") {
          await axiosInstance.post("/admin/users", {
            username: fd.get("username"),
            fullName: fd.get("fullName"),
            email: fd.get("email"),
            password: fd.get("password"),
            role: fd.get("role") || "USER",
            plan: fd.get("plan") || "free",
            isVerified: fd.get("isVerified") === "true",
          });
        } else if (section === "Subscriptions") {
          await axiosInstance.post("/admin/subscriptions", {
            userId: fd.get("userId"),
            plan: fd.get("plan") || "free",
            status: fd.get("status") || "active",
          });
        }
      } else if (modalMode === "edit" && selectedRow) {
        if (section === "Users") {
          await axiosInstance.patch(`/admin/users/${selectedRow._id}`, {
            fullName: fd.get("fullName"),
            isVerified: fd.get("isVerified") === "true",
            isSuspended: fd.get("isSuspended") === "true",
            role: fd.get("role"),
          });
        } else if (section === "Posts") {
          await axiosInstance.patch(`/admin/posts/${selectedRow._id}`, {
            visibility: fd.get("visibility"),
            isDeleted: fd.get("isDeleted") === "true",
            caption: fd.get("caption"),
          });
        } else if (section === "Stories") {
          await axiosInstance.patch(`/admin/stories/${selectedRow._id}`, {
            privacy: fd.get("privacy"),
            isDeleted: fd.get("isDeleted") === "true",
          });
        } else if (section === "Comments") {
          await axiosInstance.patch(`/admin/comments/${selectedRow._id}`, {
            text: fd.get("text"),
            isReported: fd.get("isReported") === "true",
            isDeleted: fd.get("isDeleted") === "true",
          });
        } else if (section === "Subscriptions") {
          await axiosInstance.patch(`/admin/subscriptions/${selectedRow._id}`, {
            plan: fd.get("plan"),
            status: fd.get("status"),
          });
        } else if (section === "Reports") {
          await axiosInstance.patch(`/admin/reports/${selectedRow._id}`, {
            status: fd.get("status"),
            resolutionNote: fd.get("resolutionNote"),
            hideTarget: fd.get("hideTarget") === "true",
          });
        }
      }
      setModalMode(null);
      setSelectedRow(null);
      notify(t("Changes saved successfully"));
      fetchSectionData();
      fetchOverview();
    } catch (err) {
      notify(
        axios.isAxiosError(err)
          ? err.response?.data?.message || t("Action failed")
          : t("Action failed"),
      );
    } finally {
      setSaving(false);
    }
  };

  if (!authorized) {
    return (
      <div className="min-h-screen bg-ig-bg text-ig-text flex items-center justify-center p-6">
        <div className="w-full max-w-[360px] bg-ig-surface border border-ig-border rounded-xl px-7 py-9 flex flex-col items-center text-center gap-3.5 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-white grid place-items-center shadow-md shadow-[#dc2743]/25">
            <Shield size={21} />
          </div>
          <b className="text-sm font-semibold text-ig-text">
            {t("Checking administrator access…")}
          </b>
        </div>
      </div>
    );
  }

  const adminName =
    currentUser?.fullName || currentUser?.username || t("Administrator");

  return (
    <div className="min-h-screen bg-ig-bg text-ig-text text-[13px] flex">
      {/* Left Sidebar */}
      <aside className="w-16 md:w-[220px] lg:w-[250px] bg-ig-surface border-r border-ig-border h-screen fixed left-0 top-0 px-2 md:px-4 flex flex-col z-20 transition-all">
        {/* Brand Header */}
        <div className="h-[76px] flex items-center justify-center md:justify-start gap-2 md:px-2">
          <InstaBrandIcon size={30} />
          <span className="hidden md:inline-block font-bold text-[8px] tracking-widest uppercase text-ig-muted bg-ig-bg border border-ig-border px-1.5 py-1 rounded ml-1">
            {t("ADMIN")}
          </span>
        </div>

        {/* Workspace Switcher */}
        {/* Workspace Switcher */}
        <div className="hidden md:block text-[9px] tracking-widest uppercase font-bold text-ig-muted px-2.5 pt-3 pb-2">
          {t("Workspace")}
        </div>
        <button
          type="button"
          onClick={() => router.push("/")}
          title={t("Back to app")}
          className="w-full h-[46px] md:h-[54px] border border-ig-border hover:bg-ig-hover rounded-lg flex items-center justify-center md:justify-start p-2 gap-2.5 cursor-pointer transition-colors"
        >
          <InstaBrandIcon showWordmark={false} size={28} />
          <div className="hidden md:grid gap-0.5 flex-1 min-w-0 text-left">
            <b className="text-xs font-semibold text-ig-text truncate">
              Instaplatform
            </b>
            <small className="text-[10px] text-ig-muted truncate">
              {t("Social network")}
            </small>
          </div>
          <ChevronDown
            size={15}
            className="hidden md:block text-ig-muted shrink-0"
          />
        </button>

        {/* Navigation Links */}
        <div className="hidden md:block text-[9px] tracking-widest uppercase font-bold text-ig-muted px-2.5 pt-7 pb-2">
          {t("Menu")}
        </div>
        <nav className="flex flex-col gap-1 mt-3 md:mt-0 overflow-y-auto">
          {NAV_ITEMS.map(({ name, icon: Icon }) => {
            const isSelected = section === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => switchSection(name)}
                title={t(name)}
                className={`h-10 w-full flex items-center justify-center md:justify-start gap-3 px-0 md:px-2.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-gradient-to-r from-[#f09433]/10 via-[#dc2743]/10 to-[#bc1888]/10 text-ig-text font-bold"
                    : "text-ig-muted hover:bg-ig-hover hover:text-ig-text font-medium"
                }`}
              >
                <Icon
                  size={18}
                  strokeWidth={isSelected ? 2.2 : 1.85}
                  className={
                    isSelected ? "text-[#cc2366] shrink-0" : "shrink-0"
                  }
                />
                <span className="hidden md:inline truncate">{t(name)}</span>
                {name === "Reports" && (overview?.reports ?? 0) > 0 && (
                  <i className="hidden md:inline-block not-italic rounded-full bg-[#ff3040]/15 text-[#ff3040] font-bold text-[10px] px-2 py-0.5 ml-auto">
                    {overview?.reports}
                  </i>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Utility Links & Profile */}
        <div className="mt-auto pb-3.5 pt-2">
          <button
            type="button"
            onClick={() => notify(t("Settings"))}
            title={t("Settings")}
            className="h-10 w-full flex items-center justify-center md:justify-start gap-3 px-0 md:px-2.5 mb-0.5 rounded-lg text-xs font-medium text-ig-muted hover:bg-ig-hover hover:text-ig-text transition-colors cursor-pointer"
          >
            <Settings size={18} className="shrink-0" />
            <span className="hidden md:inline truncate">{t("Settings")}</span>
          </button>
          <button
            type="button"
            onClick={() => notify(t("Help center"))}
            title={t("Help center")}
            className="h-10 w-full flex items-center justify-center md:justify-start gap-3 px-0 md:px-2.5 rounded-lg text-xs font-medium text-ig-muted hover:bg-ig-hover hover:text-ig-text transition-colors cursor-pointer"
          >
            <CircleHelp size={18} className="shrink-0" />
            <span className="hidden md:inline truncate">
              {t("Help center")}
            </span>
          </button>

          <div
            ref={profileMenuRef}
            className="relative border-t border-ig-border pt-3.5 mt-3 flex items-center justify-center md:justify-start gap-2.5 px-0.5"
          >
            {profileMenuOpen && (
              <div className="absolute bottom-14 left-0 md:left-auto md:right-0 z-40 w-44 rounded-xl border border-ig-border bg-ig-surface shadow-lg py-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setProfileMenuOpen(false);
                    handleSignOut();
                  }}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-xs font-medium text-[#ff3040] hover:bg-ig-hover transition-colors cursor-pointer"
                >
                  <LogOut size={15} />
                  <span>{t("Sign out")}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              className="w-[34px] h-[34px] rounded-full grid place-items-center bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-white font-bold text-[11px] shrink-0 cursor-pointer md:cursor-default"
            >
              {getInitials(adminName)}
            </button>
            <div className="hidden md:grid gap-0.5 flex-1 min-w-0">
              <b className="text-[11px] font-semibold text-ig-text truncate">
                {adminName}
              </b>
              <small className="text-[10px] text-ig-muted truncate">
                {t("Administrator")}
              </small>
            </div>
            <button
              type="button"
              title={t("Sign out")}
              aria-expanded={profileMenuOpen}
              onClick={() => setProfileMenuOpen((prev) => !prev)}
              className="hidden md:grid place-items-center w-7 h-7 rounded-lg text-ig-muted hover:text-ig-text hover:bg-ig-hover transition-colors cursor-pointer"
            >
              <MoreHorizontal size={18} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="ml-16 md:ml-[220px] lg:ml-[250px] w-[calc(100%-4rem)] md:w-[calc(100%-220px)] lg:w-[calc(100%-250px)] min-w-0 transition-all">
        {/* Sticky Top Bar */}
        <header className="h-14 sm:h-16 bg-ig-surface border-b border-ig-border flex items-center justify-between px-4 sm:px-6 lg:px-9 sticky top-0 z-10">
          <div className="flex items-center gap-2.5 text-[11px] text-ig-muted">
            <span>{t("Workspace")}</span>
            <span className="opacity-40">/</span>
            <b className="text-ig-text font-semibold">{t(section)}</b>
          </div>

          <div className="flex items-center gap-2 sm:gap-3.5">
            <div className="h-8 flex items-center gap-1.5 text-ig-muted">
              <Languages size={16} />
              <select
                aria-label="Language"
                value={lang}
                onChange={(e) => changeLanguage(e.target.value)}
                className="bg-transparent text-[11px] font-medium text-ig-text outline-none cursor-pointer"
              >
                <option value="en" className="bg-ig-surface text-ig-text">
                  EN
                </option>
                <option value="es" className="bg-ig-surface text-ig-text">
                  ES
                </option>
                <option value="hi" className="bg-ig-surface text-ig-text">
                  हिंदी
                </option>
                <option value="pt" className="bg-ig-surface text-ig-text">
                  PT
                </option>
                <option value="zh" className="bg-ig-surface text-ig-text">
                  中文
                </option>
                <option value="fr" className="bg-ig-surface text-ig-text">
                  FR
                </option>
              </select>
            </div>

            <button
              type="button"
              onClick={toggle}
              title={t("Toggle theme")}
              className="w-[34px] h-[34px] border border-ig-border rounded-lg grid place-items-center bg-ig-surface hover:bg-ig-hover text-ig-muted hover:text-ig-text transition-colors cursor-pointer"
            >
              {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            <button
              type="button"
              onClick={() => notify(t("You’re all caught up"))}
              title={t("Notifications")}
              className="w-[34px] h-[34px] border border-ig-border rounded-lg grid place-items-center bg-ig-surface hover:bg-ig-hover text-ig-muted hover:text-ig-text relative transition-colors cursor-pointer"
            >
              <Bell size={17} />
              <i className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#ff3040] ring-1 ring-ig-surface" />
            </button>

            <div className="h-6 border-l border-ig-border" />

            <button
              type="button"
              onClick={() => notify(t("Signed in as administrator"))}
              className="flex items-center gap-1.5 cursor-pointer"
            >
              <div className="w-[30px] h-[30px] rounded-full grid place-items-center bg-gradient-to-tr from-[#f09433] via-[#dc2743] to-[#bc1888] text-white font-bold text-[10px]">
                {getInitials(adminName)}
              </div>
              <ChevronDown size={14} className="text-ig-muted" />
            </button>
          </div>
        </header>

        {/* Page Container */}
        <div className="max-w-[1380px] mx-auto px-3.5 sm:px-6 lg:px-10 pt-6 sm:pt-8">
          {section === "Overview" ? (
            <OverviewSection
              adminName={adminName}
              overview={overview}
              onRefresh={fetchOverview}
              onNavigate={switchSection}
              t={t}
            />
          ) : (
            <AdminDataTable
              section={section}
              rows={rows}
              statusCounts={statusCounts}
              loading={loading}
              errorMsg={errorMsg}
              pagination={pagination}
              query={query}
              statusFilter={statusFilter}
              extraFilter={extraFilter}
              thirdFilter={thirdFilter}
              fourthFilter={fourthFilter}
              startDate={startDate}
              endDate={endDate}
              sortBy={sortBy}
              sortDir={sortDir}
              onQueryChange={(val) => {
                setQuery(val);
                setPage(1);
              }}
              onStatusChange={(val) => {
                setStatusFilter(val);
                setPage(1);
              }}
              onExtraChange={(val) => {
                setExtraFilter(val);
                setPage(1);
              }}
              onThirdChange={(val) => {
                setThirdFilter(val);
                setPage(1);
              }}
              onFourthChange={(val) => {
                setFourthFilter(val);
                setPage(1);
              }}
              onStartDateChange={(val) => {
                setStartDate(val);
                setPage(1);
              }}
              onEndDateChange={(val) => {
                setEndDate(val);
                setPage(1);
              }}
              onSortByChange={(val) => {
                setSortBy(val);
                setPage(1);
              }}
              onToggleSortDir={() =>
                setSortDir((d) => (d === "desc" ? "asc" : "desc"))
              }
              onPageChange={setPage}
              onResetFilters={resetFilters}
              onOpenModal={(mode, row) => {
                setSelectedRow(row ?? null);
                setModalMode(mode);
              }}
              t={t}
            />
          )}

          {/* Footer */}
          <footer className="h-[69px] flex items-center justify-between text-ig-muted text-[9px] sm:text-[10px] mt-1">
            <span>{t("copyright")}</span>
            <span className="flex items-center gap-1.5">
              <i className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {t("All systems normal")}
            </span>
          </footer>
        </div>
      </main>

      {/* Create / Edit / Delete Modal */}
      {modalMode && section !== "Overview" && (
        <RecordModal
          section={section}
          mode={modalMode}
          selectedRow={selectedRow}
          saving={saving}
          onClose={() => setModalMode(null)}
          onDelete={handleDelete}
          onSave={handleSave}
          t={t}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed z-30 bottom-5 left-1/2 -translate-x-1/2 px-4 py-2.5 bg-neutral-900 dark:bg-neutral-800 text-white border border-white/10 rounded-lg shadow-lg text-[11px] flex items-center gap-2">
          <span className="text-emerald-400 font-bold">✓</span>
          {toast}
        </div>
      )}
    </div>
  );
}
