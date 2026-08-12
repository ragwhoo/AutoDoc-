import { ProfilePage } from "@/components/profile/ProfilePage";
import { ToastProvider } from "@/components/ui/Toast";

export default function ProfileRoute() {
  return (
    <ToastProvider>
      <ProfilePage />
    </ToastProvider>
  );
}
