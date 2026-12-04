"use client";

import MobileHeader from "@/components/insta/MobileHeader";
import MobileNav from "@/components/insta/MobileNav";
import RightSidebar from "@/components/insta/RightSidebar";
import Sidebar from "@/components/insta/Sidebar";
import Stories from "@/components/insta/Stories";
import Postcard from "@/components/insta/Postcard";
import { useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";
import { useTranslations } from "next-intl";

export default function Home() {
  const t = useTranslations("Common");

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const fetchPosts = async () => {
    try {
      const res = await axiosInstance.get("/posts");
      setPosts(res.data.posts);
    } catch (error) {
      console.log(error);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    fetchPosts();
  }, []);

  return (
    <div className="bg-ig-surface md:bg-ig-ig min-h-screen">
      <MobileHeader />
      <Sidebar />
      <div className="md:pl-[72px] xl:pl-[244px] pt-[44px] md:pt-0 pb-[56px] md:pb-0">
        <div className="max-w-[935px] mx-auto flex gap-8 justify-center">
          <main className="w-full md:max-w-[470px]">
            <Stories />
            {loading ? (
              <div className="flex justify-center py-20">
                <p className="text-ig-muted">{t("loadingPosts")}</p>
              </div>
            ) : (
              <>
                {posts.map((post: any) => (
                  <Postcard key={post._id} post={post} />
                ))}
              </>
            )}
            <div className="flex flex-col items-center py-8 gap-2 px-4">
              <div className="w-12 h-12 rounded-full bg-ig-border flex items-center justify-center">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  className="text-ig-muted"
                >
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
              </div>
              <p className="text-sm font-semibold text-ig-text">
                {t("caughtUp")}
              </p>

              <p className="text-sm text-ig-muted text-center">
                {t("allPostsSeen")}
              </p>
            </div>
          </main>
          <RightSidebar />
        </div>
      </div>
      <MobileNav />
    </div>
  );
}
