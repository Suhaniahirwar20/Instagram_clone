import Sidebar from "@/components/insta/Sidebar";
import SettingsSidebar from "@/components/insta/SettingsSidebar";
import CloseFriendsMain from "@/components/insta/CloseFriendsMain";

const CloseFriendsPage = () => {
  return (
    <div className="min-h-screen bg-ig-bg">
      <Sidebar />
      <SettingsSidebar />
      <CloseFriendsMain />
    </div>
  );
};

export default CloseFriendsPage;