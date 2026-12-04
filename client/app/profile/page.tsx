"use client";

import ProfileView from "@/components/insta/ProfileView";
import useAuthStore from "@/store/authStore";
import axiosInstance from "@/lib/axios";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";

export default function Page() {
  const authUser = useAuthStore((state) => state.user);
  const t = useTranslations("Common");

  const [profileData, setProfileData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authUser?.username) return;

    const fetchProfile = async () => {
      try {
        const res = await axiosInstance.get(`/profile/${authUser.username}`);

        setProfileData(res.data);
      } catch (error) {
        console.error("Profile fetch error:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [authUser?.username]);

  if (loading) {
    return <div>{t("loadingProfile")}</div>;
  }

  if (!profileData) {
    return <div>{t("unableToLoadProfile")}</div>;
  }

  return <ProfileView user={profileData} isOwnProfile />;
}
