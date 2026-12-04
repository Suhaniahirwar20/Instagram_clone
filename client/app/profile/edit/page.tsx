import Sidebar from "@/components/insta/Sidebar";
import SettingsSidebar from "@/components/insta/SettingsSidebar";
import EditProfileMain from "@/components/insta/EditProfileMain";

const EditProfilePage = () => {
  return (
    <div className="min-h-screen bg-ig-bg">
      <Sidebar />
      <SettingsSidebar />
      <EditProfileMain />
    </div>
  );
};

export default EditProfilePage;
