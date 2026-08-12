import { SignInPage } from "@/components/auth/SignInPage";
import { ToastProvider } from "@/components/ui/Toast";

export default function SignInRoute() {
  return (
    <ToastProvider>
      <SignInPage />
    </ToastProvider>
  );
}
