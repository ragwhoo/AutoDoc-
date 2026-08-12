"use client";
import Link from "next/link";

function GradientCode({ code }: { code: string }) {
  return (
    <svg viewBox="0 0 800 300" className="w-full max-w-[20rem] select-none sm:max-w-md" aria-hidden="true">
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="middle"
        fill="rgba(244,91,60,0.15)"
        stroke="rgba(244,91,60,0.6)"
        strokeWidth="2"
        strokeDasharray="40 20"
        className="font-black tracking-tighter"
        style={{ fontSize: "20rem" }}
      >
        {code}
      </text>
    </svg>
  );
}

export function NotFoundPage({
  code = "404",
  title = "No, no, that's right.",
  description = "This is a 404 page. And this page exists, no matter what anyone says.",
}: {
  code?: string;
  title?: string;
  description?: string;
}) {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-6 py-16" style={{ backgroundColor: "#fdfcfa" }}>
      {/* Grid background */}
      <div
        className="pointer-events-none absolute inset-0 z-0 opacity-[0.06]"
        style={{
          backgroundImage: `
            repeating-linear-gradient(0deg, transparent, transparent 19px, #F45B3C 19px, #F45B3C 20px, transparent 20px, transparent 39px, #F45B3C 39px, #F45B3C 40px),
            repeating-linear-gradient(90deg, transparent, transparent 19px, #F45B3C 19px, #F45B3C 20px, transparent 20px, transparent 39px, #F45B3C 39px, #F45B3C 40px)
          `,
          backgroundSize: "40px 40px",
        }}
      />

      <section aria-labelledby="error-one-title" className="z-10 mx-auto flex w-full max-w-lg flex-col items-center text-center">
        <GradientCode code={code} />

        <div className="flex flex-col items-center gap-2">
          <h1 id="error-one-title" className="text-xl font-bold tracking-tight text-[var(--color-text-primary)] leading-snug sm:text-2xl">
            {title}
          </h1>
          <p className="mx-auto max-w-xs text-sm leading-relaxed text-[var(--color-text-secondary)] sm:max-w-sm sm:text-base">
            {description}
          </p>
        </div>

        <Link
          href="/"
          className="mt-6 inline-flex h-10 items-center gap-2 rounded-full bg-[#F45B3C] px-6 text-sm font-semibold text-white shadow-[inset_0_2px_4px_0_rgba(255,255,255,0.3),0_2px_6px_0_rgba(244,91,60,0.4)] transition-opacity hover:opacity-90"
        >
          Go Back Home
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z" />
            <polyline points="9,22 9,12 15,12 15,22" />
          </svg>
        </Link>
      </section>
    </main>
  );
}
