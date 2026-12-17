
"use client";

import Sidebar from "@/components/insta/Sidebar";
import MobileHeader from "@/components/insta/MobileHeader";
import MobileNav from "@/components/insta/MobileNav";
import SubscriptionManager from "@/components/insta/SubscriptionManager";

export default function SubscriptionPage() {
  return (
    <div className="bg-ig-bg min-h-screen text-ig-text">
      <MobileHeader />
      <Sidebar />

      <div className="md:pl-[72px] xl:pl-[244px] pt-[56px] md:pt-8 pb-[76px] md:pb-12">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <SubscriptionManager />
        </div>
      </div>

      <MobileNav />
    </div>
  );
}
