"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";

const LAYERS = [140, 141, 142, 143, 144, 145, 146];

export function ParallaxHero({ children }: { children?: React.ReactNode }) {
  const imgRefs = useRef<Record<number, HTMLImageElement | null>>({});

  useEntrance(imgRefs);

  return (
    <section className="relative min-h-screen overflow-hidden bg-[var(--color-surface-hover)]">
      {LAYERS.map((z) => (
        <div
          key={z}
          className="absolute inset-0"
          style={{ zIndex: 300 - z, pointerEvents: "none" }}
        >
          <img
            ref={(el) => {
              imgRefs.current[z] = el;
            }}
            src={`/parallax/${z}.png`}
            alt=""
            className="w-full h-full object-cover"
            draggable={false}
          />
        </div>
      ))}

      {/* Content sits above all parallax layers */}
      <div className="relative z-[200] flex min-h-screen flex-col items-center justify-center px-8 py-16 text-center">
        {children}
      </div>
    </section>
  );
}

// On load, layers rise up from the bottom (baseline) into place, staggered.
// The background layer (146) simply fades in.
function useEntrance(imgRefs: React.MutableRefObject<Record<number, HTMLImageElement | null>>) {
  const started = useRef(false);
  useGsapOnce(() => {
    const front = [140, 141, 142, 143, 144, 145]
      .map((z) => imgRefs.current[z])
      .filter(Boolean) as HTMLImageElement[];

    // Foreground layers rise from below the section.
    gsap.fromTo(
      front,
      { y: () => sectionHeight(), opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 1.1,
        ease: "power3.out",
        stagger: 0.08,
        delay: 0.1,
      }
    );

    // Background layer fades in.
    const bg = imgRefs.current[146];
    if (bg) {
      gsap.fromTo(
        bg,
        { opacity: 0 },
        { opacity: 1, duration: 1.8, ease: "power2.out", delay: 0.3 }
      );
    }

    return () => {
      gsap.killTweensOf([...front, bg].filter(Boolean) as HTMLImageElement[]);
    };
  }, started);
}

// Distance each layer travels up on load (roughly full viewport height).
function sectionHeight(): number {
  return typeof window !== "undefined" ? window.innerHeight : 800;
}

// Helper: run a gsap effect once on mount (client only).
function useGsapOnce(effect: () => () => void, started: React.MutableRefObject<boolean>) {
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const cleanup = effect();
    return cleanup;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
