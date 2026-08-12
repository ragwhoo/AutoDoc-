import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { ProjectsHome } from "@/components/projects/ProjectsHome";
import { ToastProvider } from "@/components/ui/Toast";

export default async function Home() {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  return (
    <ToastProvider>
      <ProjectsHome />
    </ToastProvider>
  );
}
