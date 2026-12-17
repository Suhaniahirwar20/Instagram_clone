import { create } from "zustand";
import axiosInstance from "@/lib/axios";

const STORAGE_KEY = "insta_viewed_story_slides";

const loadCachedSlides = (): Set<string> => {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
};

const saveCachedSlides = (set: Set<string>) => {
  if (typeof window === "undefined") return;
  try {
    // Keep only the last 500 slide keys so localStorage stays tiny
    const arr = Array.from(set).slice(-500);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
  } catch {}
};

interface StoryState {
  viewedSlideIds: Set<string>;
  // Maps userId -> array of active "storyId:mediaId" keys
  userActiveSlides: Record<string, string[]>;
  syncFromBackend: (stories: any[], backendViewedIds?: string[]) => void;
  fetchStoryStatus: () => Promise<void>;
  markSlideViewed: (storyId: string, mediaId: string) => void;
  hasUnviewedStory: (userId?: string) => boolean;
  hasActiveStory: (userId?: string) => boolean;
}

const useStoryStore = create<StoryState>((set, get) => ({
  viewedSlideIds: loadCachedSlides(),
  userActiveSlides: {},

  syncFromBackend: (stories, backendViewedIds = []) => {
    // Preserve locally cached views and merge backend views.
    const merged = new Set([...get().viewedSlideIds, ...backendViewedIds]);

    saveCachedSlides(merged);

    const activeMap: Record<string, string[]> = {};

    for (const story of stories) {
      const uid = String(story.user?._id || story.user);

      if (!uid || !Array.isArray(story.media)) continue;

      if (!activeMap[uid]) activeMap[uid] = [];

      for (const m of story.media) {
        activeMap[uid].push(`${story._id}:${m._id}`);
      }
    }

    set({
      viewedSlideIds: merged,
      userActiveSlides: activeMap,
    });
  },

  fetchStoryStatus: async () => {
    try {
      const res = await axiosInstance.get("stories");
      get().syncFromBackend(
        res.data.stories || [],
        res.data.viewedSlideIds || [],
      );
    } catch (err) {
      console.error("Sync story status error:", err);
    }
  },

  markSlideViewed: (storyId, mediaId) => {
    const key = `${storyId}:${mediaId}`;
    const current = get().viewedSlideIds;
    if (current.has(key)) return;

    const next = new Set(current);
    next.add(key);
    saveCachedSlides(next);
    set({ viewedSlideIds: next });
  },

  hasActiveStory: (userId) => {
    if (!userId) return false;
    return (get().userActiveSlides[String(userId)]?.length ?? 0) > 0;
  },

  hasUnviewedStory: (userId) => {
    if (!userId) return false;
    const slides = get().userActiveSlides[String(userId)];
    if (!slides || slides.length === 0) return false;
    const viewed = get().viewedSlideIds;
    return slides.some((key) => !viewed.has(key));
  },
}));

export default useStoryStore;
