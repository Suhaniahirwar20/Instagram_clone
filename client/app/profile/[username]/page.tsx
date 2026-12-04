"use client";

import ProfileView from "@/components/insta/ProfileView";
import axiosInstance from "@/lib/axios";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import useAuthStore from "@/store/authStore";
import { useTranslations } from "next-intl";

export default function Page() {
  const t = useTranslations("Common");
  const params = useParams();
  const currentUser = useAuthStore((state) => state.user);

  const username = Array.isArray(params.username)
    ? params.username[0]
    : params.username;

  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!username) {
      setLoading(false);
      return;
    }

    const fetchUser = async () => {
      try {
        setLoading(true);

        const res = await axiosInstance.get(`/profile/${username}`);
        setUser(res.data);
      } catch (error) {
        console.error("Profile fetch error:", error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [username]);

  if (loading) {
    return <div className="flex justify-center py-10">{t("loadingProfile")}</div>;
  }

  if (!user?.user) {
    return <div className="flex justify-center py-10">{t("userNotFound")}</div>;
  }

  const isOwn = user.user._id === currentUser?._id;

  return <ProfileView user={user} isOwnProfile={isOwn} />;
}
