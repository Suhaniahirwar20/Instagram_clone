"use client";
import {
  Home,
  Search,
  Compass,
  Film,
  MessageCircle,
  Heart,
  PlusSquare,
  Menu,
  Bookmark,
  Settings,
  Activity,
  Sun,
  Moon,
  LogOut,
  Crown,
  Shield,
  UserRound,
} from "lucide-react";
import { useTheme } from "@/lib/theme-context";
import { mockConversations } from "@/lib/mock-data";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { useCreateModal } from "@/lib/createModelContext";
import axiosInstance from "@/lib/axios";
import useAuthStore from "@/store/authStore";
import { toast } from "../ui/toast";
import { useTranslations } from "next-intl";

const Sidebar = () => {
  const t = useTranslations("Common");
  const tAdmin = useTranslations("Admin");
  const totalUnread = mockConversations.reduce((s, c) => s + c.unread, 0);
  const { theme, toggle } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const [moreOpen, setMoreOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const { open: openCreate } = useCreateModal();

  const navItems: {
    key:
      | "home"
      | "search"
      | "explore"
      | "reels"
      | "messages"
      | "notifications"
      | "subscription";
    icon: typeof Home;
    href: string;
    badge: number;
  }[] = [
    { key: "home", icon: Home, href: "/", badge: 0 },
    { key: "search", icon: Search, href: "/search", badge: 0 },
    { key: "explore", icon: Compass, href: "/explore", badge: 0 },
    { key: "reels", icon: Film, href: "/reels", badge: 0 },
    {
      key: "messages",
      icon: MessageCircle,
      href: "/messages",
      badge: totalUnread,
    },
    {
      key: "notifications",
      icon: Heart,
      href: "/notifications",
      badge: 0,
    },
    {
      key: "subscription",
      icon: Crown,
      href: "/subscription",
      badge: 0,
    },
  ];

  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);
  const isAdmin = user?.role === "ADMIN" || user?.role === "admin";

  const handlelogout = async () => {
    if (loggingOut) return;

    setLoggingOut(true);
    let serverLogoutSucceeded = false;

    try {
      const res = await axiosInstance.post("/auth/logout");

      if (!res.data.success) {
        throw new Error(res.data.message || "Server logout failed");
      }

      serverLogoutSucceeded = true;
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      logout();
      router.replace("/login");
    }

    if (serverLogoutSucceeded) {
      toast.add({
        type: "success",
        title: t("logoutSuccess"),
      });
    } else {
      toast.add({
        type: "error",
        description: t("logoutServerUnconfirmed"),
      });
    }
  };

  const isActive = (href: string) => pathname === href;

  return (
    <aside className="hidden md:flex flex-col fixed left-0 top-0 h-screen w-[72px] xl:w-[244px] bg-ig-surface border-r border-ig-border px-3 py-5 z-50 justify-between">
      <div className="flex flex-col gap-1">
        {/* Logo */}
        <Link
          href="/"
          className="h-[72px] flex items-center px-3 mb-2 rounded-lg hover:bg-ig-hover transition-colors"
        >
          <span className="xl:hidden text-ig-text">
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
              <circle cx="12" cy="12" r="4" />
              <circle
                cx="17.5"
                cy="6.5"
                r="1.5"
                fill="currentColor"
                stroke="none"
              />
            </svg>
          </span>
          <span className="hidden xl:block instagram-font text-[28px] leading-none text-ig-text">
            Instagram
          </span>
        </Link>

        {/* Nav items */}
        {navItems.map(({ key, icon: Icon, href, badge }) => (
          <Link
            key={key}
            href={href}
            className={`flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-ig-hover transition-colors ${isActive(href) ? "font-bold" : ""}`}
          >
            <div className="relative shrink-0">
              <Icon
                size={24}
                strokeWidth={isActive(href) ? 2.5 : 1.5}
                className="text-ig-text"
              />
              {badge > 0 && (
                <span className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-[#ed4956] text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {badge}
                </span>
              )}
            </div>
            <span
              className={`hidden xl:block text-[15px] text-ig-text ${isActive(href) ? "font-semibold" : "font-normal"}`}
            >
              {t(key)}
            </span>
          </Link>
        ))}

        {/* Create — opens modal */}
        <button
          onClick={openCreate}
          className="flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-ig-hover transition-colors w-full"
        >
          <PlusSquare
            size={24}
            strokeWidth={1.5}
            className="shrink-0 text-ig-text"
          />
          <span className="hidden xl:block text-[15px] text-ig-text font-normal">
            {t("create")}
          </span>
        </button>

        {/* Profile */}
        <Link
          href="/profile"
          className={`flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-ig-hover transition-colors ${isActive("/profile") ? "font-bold" : ""}`}
        >
          <div className="w-6 h-6 rounded-full overflow-hidden shrink-0 bg-ig-hover flex items-center justify-center">
            {user?.profilePicture ? (
              <img
                src={user.profilePicture}
                alt={user?.username || t("user")}
                className="w-full h-full object-cover"
              />
            ) : (
              <UserRound size={16} className="text-ig-muted" />
            )}
          </div>
          <span className="hidden xl:block text-[15px] text-ig-text">
            {t("profile")}
          </span>
        </Link>

        {/* Admin Dashboard Link (Admins only) */}
        {isAdmin && (
          <Link
            href="/admin"
            className={`flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-ig-hover transition-colors ${isActive("/admin") ? "font-bold" : ""}`}
          >
            <Shield
              size={24}
              strokeWidth={1.8}
              className="shrink-0 text-[#cc2366]"
            />
            <span className="hidden xl:block text-[15px] text-ig-text">
              {tAdmin("Admin dashboard")}
            </span>
          </Link>
        )}
      </div>

      {/* More */}
      <div className="relative z-50">
        {moreOpen && (
          <div
            className="absolute bottom-14 left-0 z-[70] w-[250px] rounded-2xl
           border border-ig-border bg-white dark:bg-neutral-900 shadow-xl
           overflow-hidden"
          >
            {(
              [
                { icon: Settings, key: "settings" },
                { icon: Activity, key: "yourActivity" },
                { icon: Bookmark, key: "saved" },
              ] as const
            ).map(({ icon: Icon, key }) => (
              <button
                key={key}
                onClick={() => {
                  if (key === "settings") {
                    router.push("/profile/edit");
                    setMoreOpen(false);
                  }
                }}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm text-ig-text hover:bg-ig-hover transition-colors"
              >
                <Icon size={18} />
                {t(key)}
              </button>
            ))}
            {/* Theme toggle */}
            <button
              onClick={toggle}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-ig-text hover:bg-ig-hover transition-colors"
            >
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
              {theme === "light" ? t("switchToDark") : t("switchToLight")}
            </button>
            <div className="h-px bg-ig-border my-1" />
            <button
              type="button"
              disabled={loggingOut}
              className="w-full flex items-center gap-3 px-4 py-3 text-sm text-ig-text hover:bg-ig-hover transition-colors disabled:opacity-50"
              onClick={handlelogout}
            >
              <LogOut size={18} />
              {loggingOut ? t("loggingOut") : t("logout")}
            </button>
          </div>
        )}
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-haspopup="true"
          onClick={() => setMoreOpen((prev) => !prev)}
          aria-label={t("more")}
          className="flex items-center gap-4 px-3 py-3 rounded-lg hover:bg-ig-hover transition-colors w-full"
        >
          <Menu size={24} strokeWidth={1.5} className="text-ig-text shrink-0" />
          <span className="hidden xl:block text-[15px] text-ig-text">
            {t("more")}
          </span>
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;