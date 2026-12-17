"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Plus, ChevronLeft, ChevronRight, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { socket } from "@/lib/socket";
import axiosInstance from "@/lib/axios";
import useAuthStore from "@/store/authStore";
import StoryViewer from "./StoryViewer";
import StoryCreatorModal from "./StoryCreatorModal";
import useStoryStore from "@/store/storyStore";

interface StoryUser {
  _id: string;
  username: string;
  fullName?: string;
  profilePicture?: string;
}

interface BackendStory {
  _id: string;
  user: StoryUser;
  media: {
    _id: string;
    url: string;
    publicId?: string;
    type: "image" | "video";
    duration?: number;
  }[];
  privacy: string;
  createdAt: string;
  expiresAt: string;
}

export interface FlattenedSlide {
  storyId: string;
  mediaId: string;
  url: string;
  type: "image" | "video";
  duration: number;
  privacy: string;
  createdAt: string;
  expiresAt: string;
}

export interface StoryGroup {
  user: {
    _id: string;
    username: string;
    profilePic: string;
    fullName?: string;
  };
  slides: FlattenedSlide[];
}

function StoryRing({
  user,
  isSelf = false,
  hasStory = true,
  viewed = false,
  isCloseFriends = false,
  onClick,
  onAddClick,
}: {
  user: {
    username: string;
    profilePic?: string;
  };
  isSelf?: boolean;
  hasStory?: boolean;
  viewed?: boolean;
  isCloseFriends?: boolean;
  onClick?: () => void;
  onAddClick?: (e: React.MouseEvent) => void;
}) {
  const t = useTranslations("Common");

  return (
    <div className="flex flex-col items-center gap-[6px] shrink-0">
      <div className="relative">
        <button
          type="button"
          className="block active:opacity-80 transition-opacity"
          onClick={onClick}
        >
          <div
            className={`w-[66px] h-[66px] rounded-full p-[2px] transition-opacity ${
              hasStory
                ? viewed
                  ? "bg-[#c7c7c7]"
                  : isCloseFriends
                    ? "bg-[#00c853]"
                    : "story-gradient"
                : "bg-transparent"
            }`}
          >
            <div className="w-full h-full rounded-full bg-ig-surface p-[2px]">
              {user.profilePic ? (
                <img
                  src={user.profilePic}
                  alt={user.username}
                  className="w-full h-full rounded-full object-cover"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-ig-hover flex items-center justify-center">
                  <UserRound size={26} className="text-ig-muted" />
                </div>
              )}
            </div>
          </div>
        </button>

        {isSelf && !hasStory && (
          <button
            type="button"
            onClick={onAddClick}
            aria-label={t("addToStory")}
            className="absolute bottom-0 right-0 w-5 h-5 bg-[#0095f6] rounded-full flex items-center justify-center border-2 border-ig-surface hover:scale-105 transition-transform"
          >
            <Plus size={10} strokeWidth={3} className="text-white" />
          </button>
        )}
      </div>

      <span className="text-xs text-ig-text truncate w-[66px] text-center">
        {isSelf ? t("yourStory") : user.username}
      </span>
    </div>
  );
}

export default function Stories() {
  const t = useTranslations("Common");
  const currentUser = useAuthStore((state: any) => state.user);
  const { viewedSlideIds, syncFromBackend, markSlideViewed, hasUnviewedStory } =
    useStoryStore();

  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [viewerGroupIndex, setViewerGroupIndex] = useState(0);
  const [initialSlideIndex, setInitialSlideIndex] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const fetchStories = useCallback(async () => {
    try {
      const response = await axiosInstance.get("stories");
      const stories: BackendStory[] = response.data.stories || [];
      const backendViewedIds: string[] = response.data.viewedSlideIds || [];

      syncFromBackend(stories, backendViewedIds);

      const sortedStories = [...stories].sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
      );

      const groupedStories = sortedStories.reduce(
        (result: StoryGroup[], story) => {
          if (!story.user?._id || !story.media?.length) return result;

          let group = result.find((item) => item.user._id === story.user._id);

          if (!group) {
            group = {
              user: {
                _id: story.user._id,
                username: story.user.username,
                fullName: story.user.fullName,
                profilePic: story.user.profilePicture || "",
              },
              slides: [],
            };
            result.push(group);
          }

          story.media.forEach((item) => {
            group!.slides.push({
              storyId: story._id,
              mediaId: item._id,
              url: item.url,
              type: item.type,
              duration: item.duration || (item.type === "video" ? 15 : 5),
              privacy: story.privacy,
              createdAt: story.createdAt,
              expiresAt: story.expiresAt,
            });
          });

          return result;
        },
        [],
      );

      setGroups(groupedStories);
    } catch (error) {
      console.error("Fetch stories error:", error);
    } finally {
      setLoading(false);
    }
  }, [syncFromBackend]);

  useEffect(() => {
    fetchStories();
  }, [fetchStories]);

  const updateScrollState = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;

    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    updateScrollState();
    const el = scrollRef.current;
    if (!el) return;

    el.addEventListener("scroll", updateScrollState, { passive: true });
    window.addEventListener("resize", updateScrollState);

    return () => {
      el.removeEventListener("scroll", updateScrollState);
      window.removeEventListener("resize", updateScrollState);
    };
  }, [updateScrollState, groups]);

  const scrollBy = (dir: "left" | "right") => {
    scrollRef.current?.scrollBy({
      left: dir === "left" ? -300 : 300,
      behavior: "smooth",
    });
  };

  // Open on the first unwatched slide (or slide 0 if all were already watched)
  const handleStoryClick = (index: number) => {
    const targetGroup = groups[index];
    const firstUnwatchedIndex = targetGroup?.slides.findIndex(
      (slide) => !viewedSlideIds.has(`${slide.storyId}:${slide.mediaId}`),
    );

    setViewerGroupIndex(index);
    setInitialSlideIndex(
      firstUnwatchedIndex !== undefined && firstUnwatchedIndex !== -1
        ? firstUnwatchedIndex
        : 0,
    );
    setViewerOpen(true);
  };

  const myGroupIndex = groups.findIndex(
    (group) => group.user._id === currentUser?._id,
  );

  const otherGroups = groups
    .map((group, index) => ({ group, index }))
    .filter(({ group }) => group.user._id !== currentUser?._id);

  if (loading) {
    return (
      <div className="bg-ig-surface md:border-x md:border-t md:border-ig-border md:rounded-sm md:mb-6 px-4 py-6">
        <div className="flex gap-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="w-[66px] h-[66px] rounded-full bg-ig-hover animate-pulse shrink-0"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="bg-ig-surface md:border-x md:border-t md:border-ig-border md:rounded-sm md:mb-6 relative">
        {canScrollLeft && (
          <button
            onClick={() => scrollBy("left")}
            aria-label={t("scrollStoriesLeft")}
            className="hidden md:flex absolute left-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-ig-surface border border-ig-border items-center justify-center shadow-sm hover:bg-ig-hover transition-colors"
          >
            <ChevronLeft size={16} className="text-ig-text" />
          </button>
        )}

        {canScrollRight && (
          <button
            onClick={() => scrollBy("right")}
            aria-label={t("scrollStoriesRight")}
            className="hidden md:flex absolute right-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-ig-surface border border-ig-border items-center justify-center shadow-sm hover:bg-ig-hover transition-colors"
          >
            <ChevronRight size={16} className="text-ig-text" />
          </button>
        )}

        <div
          ref={scrollRef}
          className="flex gap-4 px-4 py-3 overflow-x-auto scrollbar-hide scroll-smooth"
        >
          <StoryRing
            user={{
              username: currentUser?.username || t("you"),
              profilePic: currentUser?.profilePicture || "",
            }}
            isSelf
            hasStory={myGroupIndex !== -1}
            viewed={
              myGroupIndex !== -1 ? !hasUnviewedStory(currentUser?._id) : true
            }
            onClick={() => {
              if (myGroupIndex !== -1) {
                handleStoryClick(myGroupIndex);
              } else {
                setCreatorOpen(true);
              }
            }}
            onAddClick={(e) => {
              e.stopPropagation();
              setCreatorOpen(true);
            }}
          />

          {otherGroups.map(({ group, index }) => {
            const hasUnviewedCloseFriends = group.slides.some(
              (s) =>
                s.privacy === "closeFriends" &&
                !viewedSlideIds.has(`${s.storyId}:${s.mediaId}`),
            );

            return (
              <StoryRing
                key={group.user._id}
                user={group.user}
                viewed={!hasUnviewedStory(group.user._id)}
                isCloseFriends={hasUnviewedCloseFriends}
                onClick={() => handleStoryClick(index)}
              />
            );
          })}
        </div>
      </div>

      {viewerOpen && (
        <StoryViewer
          groups={groups}
          initialGroupIndex={viewerGroupIndex}
          initialSlideIndex={initialSlideIndex}
          viewedSlideSet={viewedSlideIds}
          onSlideViewed={markSlideViewed}
          onClose={() => setViewerOpen(false)}
          onStoryDeleted={fetchStories}
          socket={socket}
        />
      )}

      {creatorOpen && (
        <StoryCreatorModal
          onClose={() => setCreatorOpen(false)}
          onCreated={() => {
            setCreatorOpen(false);
            fetchStories();
          }}
        />
      )}
    </>
  );
}
