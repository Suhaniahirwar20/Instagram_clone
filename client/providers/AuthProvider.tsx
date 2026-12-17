"use client";

import useAuthStore from "@/store/authStore";
import useSubscriptionStore from "@/store/subscriptionStore";
import { useEffect, type ReactNode } from "react";

type AuthProviderProps = {
  children: ReactNode;
};

export default function AuthProvider({
  children,
}: AuthProviderProps) {
  const loadUser = useAuthStore((state) => state.loadUser);
  const user = useAuthStore((state) => state.user);
  const fetchSubscription = useSubscriptionStore(
    (state) => state.fetchSubscription,
  );

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  useEffect(() => {
    if (user?._id) {
      void fetchSubscription();
    }
  }, [user?._id, fetchSubscription]);

  return <>{children}</>;
}