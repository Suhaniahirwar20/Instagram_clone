"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { suggestedUsers } from "@/lib/mock-data";
import useAuthStore from "@/store/authStore";
import useStoryStore from "@/store/storyStore";
import { UserRound } from "lucide-react";

const RightSidebar = () => {
  const t = useTranslations("Common");

  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const user = useAuthStore((state) => state.user);
  const hasActiveStory = useStoryStore((s) => s.hasActiveStory(user?._id));

  const hasUnviewedStory = useStoryStore((s) => s.hasUnviewedStory(user?._id));

  const toggleFollow = (id: string) => {
    setFollowed((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <aside className="hidden lg:block w-[200px] shrink-0 pt-6">
      <div>
        <Link href="/profile">
          <div
            className={`w-11 h-11 rounded-full overflow-hidden shrink-0 ${
              hasActiveStory
                ? hasUnviewedStory
                  ? "story-gradient p-[2px]"
                  : "bg-[#c7c7c7] p-[2px]"
                : ""
            }`}
          >
            {" "}
           <div className="w-full h-full rounded-full bg-ig-surface p-[1px] overflow-hidden">
              {user?.profilePicture ? (
                <img
                  src={user.profilePicture}
                  alt={user?.username || t("user")}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-ig-hover flex items-center justify-center">
                  <UserRound size={20} className="text-ig-muted" />
                </div>
              )}
            </div>
          </div>
        </Link>

        <div className="flex-1 min-w-0">
          <Link
            href="/profile"
            className="block text-sm font-semibold text-ig-text hover:opacity-70 truncate"
          >
            <span>{user?.username}</span>
          </Link>
          <p className="text-sm text-ig-muted truncate">{user?.fullName}</p>
        </div>

        <Link
          href="/login"
          className="text-xs font-semibold text-[#0095f6] hover:text-[#1877f2] transition-colors shrink-0"
        >
          {t("switchAccount")}
        </Link>
      </div>

      {/* Suggested */}
      <div className="flex items-center justify-between mb-3 px-1">
        <p className="text-sm font-semibold text-ig-muted">
          {t("suggestedForYou")}
        </p>

        <Link
          href="/explore"
          className="text-xs font-semibold text-ig-text hover:opacity-70"
        >
          {t("seeAll")}
        </Link>
      </div>

      <div className="flex flex-col gap-3">
        {suggestedUsers.map((user) => (
          <div key={user._id} className="flex items-center gap-3 px-1">
            <Link href={`/profile/${user.username}`}>
              <div className="w-8 h-8 rounded-full overflow-hidden shrink-0">
                {user?.profilePic ? (
                  <img
                    src={user.profilePic}
                    alt={user?.username || t("user")}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full rounded-full bg-ig-hover flex items-center justify-center">
                    <UserRound size={20} className="text-ig-muted" />
                  </div>
                )}
              </div>
            </Link>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1">
                <Link
                  href={`/profile/${user.username}`}
                  className="text-xs font-semibold text-ig-text hover:opacity-70 truncate"
                >
                  {user.username}
                </Link>

                {user.isVerified && (
                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    className="text-[#0095f6] fill-current shrink-0"
                  >
                    <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm-1.177 14.232l-3.536-3.536 1.414-1.414 2.122 2.121 4.596-4.596 1.414 1.414-5.01 5.011z" />
                  </svg>
                )}
              </div>

              <p className="text-xs text-ig-muted truncate">
                {user.followers.length > 0
                  ? t("followedBy", { count: user.followers.length })
                  : t("suggestedForYou")}
              </p>
            </div>

            <button
              onClick={() => toggleFollow(user._id)}
              className={`text-xs font-semibold transition-colors shrink-0 ${
                followed[user._id]
                  ? "text-ig-text hover:opacity-70"
                  : "text-[#0095f6] hover:text-[#1877f2] dark:text-[#38b6ff] dark:hover:text-[#5cc8ff]"
              }`}
            >
              {followed[user._id] ? t("following") : t("follow")}
            </button>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="mt-6 px-1">
        <div className="flex flex-wrap gap-x-2 gap-y-1 mb-3">
          {[
            "about",
            "help",
            "press",
            "api",
            "jobs",
            "privacy",
            "terms",
            "locations",
            "language",
          ].map((item) => (
            <a
              key={item}
              href="#"
              className="text-[11px] text-ig-muted hover:underline"
            >
              {t(item)}
            </a>
          ))}
        </div>

        <p className="text-[11px] text-ig-muted uppercase tracking-wide">
          &copy; 2026 Instagram from Meta
        </p>
      </div>
    </aside>
  );
};

export default RightSidebar;
