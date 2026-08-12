import { redirect } from "next/navigation";
import { auth } from "@/auth";
import EditorApp from "@/components/editor/EditorApp";

export default async function EditorPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/signin");
  const { id } = await params;
  return <EditorApp projectId={id} />;
}
