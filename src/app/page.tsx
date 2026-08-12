import { ProjectsHome } from "@/components/projects/ProjectsHome";
import { ToastProvider } from "@/components/ui/Toast";

export default function Home() {
  return (
    <ToastProvider>
      <ProjectsHome />
    </ToastProvider>
  );
}
