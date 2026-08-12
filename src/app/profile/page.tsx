import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ProfilePage } from "@/components/profile/ProfilePage";
import { ToastProvider } from "@/components/ui/Toast";

export default async function ProfileRoute() {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  return (
    <ToastProvider>
      <ProfilePage />
    </ToastProvider>
  );
}
