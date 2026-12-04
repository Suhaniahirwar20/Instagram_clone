"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Search, Compass, Film, PlusSquare } from "lucide-react";
import { useCreateModal } from "@/lib/createModelContext";
import useAuthStore from "@/store/authStore";
import { useTranslations } from "next-intl";

export default function MobileNav() {
  const t = useTranslations("Common");
  const pathname = usePathname();
  const { open: openCreate } = useCreateModal();
  const isActive = (href: string) => pathname === href;

  const user = useAuthStore((state) => state.user);

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white dark:bg-black border-t border-ig-border z-50 flex items-center justify-around px-2 safe-area-pb h-[50px]">
      <Link href="/" className="flex items-center justify-center p-2">
        <Home
          size={24}
          strokeWidth={isActive("/") ? 2.5 : 1.5}
          className="text-ig-text"
        />
      </Link>

      <Link href="/search" className="flex items-center justify-center p-2">
        <Search
          size={24}
          strokeWidth={isActive("/search") ? 2.5 : 1.5}
          className="text-ig-text"
        />
      </Link>

      {/* Create */}
      <button
        type="button"
        aria-label={t("create")}
        onClick={openCreate}
        className="flex items-center justify-center p-2 active:opacity-60 transition-opacity"
      >
        <PlusSquare size={24} strokeWidth={1.5} className="text-ig-text" />
      </button>

      <Link href="/reels" className="flex items-center justify-center p-2">
        <Film
          size={24}
          strokeWidth={isActive("/reels") ? 2.5 : 1.5}
          className="text-ig-text"
        />
      </Link>

      <Link href="/profile" className="flex items-center justify-center p-2">
        <div
          className={`w-6 h-6 rounded-full overflow-hidden ${isActive("/profile") ? "ring-2 ring-ig-text ring-offset-1 ring-offset-ig-surface" : ""}`}
        >
          <img
            src={user?.profilePicture || "/default-avatar.png"}
            alt={user?.username || t("user")}
            className="w-full h-full object-cover"
          />
        </div>
      </Link>
    </nav>
  );
}
