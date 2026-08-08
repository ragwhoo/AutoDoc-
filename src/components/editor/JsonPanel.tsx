import type { DocumentSchema } from "@/domain/schema";

export function JsonPanel({ document }: { document: DocumentSchema }) {
  return (
    <pre className="h-full overflow-auto p-4 text-xs bg-neutral-900 text-neutral-100">
      {JSON.stringify(document, null, 2)}
    </pre>
  );
}
