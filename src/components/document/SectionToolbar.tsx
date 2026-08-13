"use client";

export function SectionToolbar({
  onAddParagraph,
  onAddList,
  onAddTable,
  onDeleteSection,
}: {
  onAddParagraph: () => void;
  onAddList: () => void;
  onAddTable: () => void;
  onDeleteSection: () => void;
}) {
  const btn =
    "text-xs font-medium px-2.5 py-1 rounded-full hover:bg-[var(--color-surface-hover)] transition-colors";
  return (
    <div className="absolute -top-9 left-0 z-30 flex items-center gap-1 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-1.5 py-1 shadow-md">
      <button type="button" className={btn} onClick={onAddParagraph}>
        Paragraph
      </button>
      <button type="button" className={btn} onClick={onAddList}>
        List
      </button>
      <button type="button" className={btn} onClick={onAddTable}>
        Table
      </button>
      <div className="w-px h-4 bg-[var(--color-border-subtle)] mx-1" />
      <button
        type="button"
        className={`${btn} text-[var(--color-error)] hover:bg-red-50`}
        onClick={onDeleteSection}
      >
        Delete section
      </button>
    </div>
  );
}