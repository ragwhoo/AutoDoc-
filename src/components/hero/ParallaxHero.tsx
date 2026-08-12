"use client";
import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const LAYERS = [140, 141, 142, 143, 144, 145, 146];

// Lower z-index (146, background) moves least; higher z-index (140, foreground) moves most.
const SPEED: Record<number, number> = {
  140: 120,
  141: 100,
  142: 80,
  143: 60,
  144: 40,
  145: 20,
  146: 0,
};

export function ParallaxHero({ children }: { children?: React.ReactNode }) {
  const sectionRef = useRef<HTMLElement>(null);
  const layerRefs = useRef<Record<number, HTMLDivElement | null>>({});
  const imgRefs = useRef<Record<number, HTMLImageElement | null>>({});

  useParallax(sectionRef, layerRefs);
  useEntrance(imgRefs);

  return (
    <section
      ref={sectionRef}
      className="relative min-h-screen overflow-hidden bg-[var(--color-surface-hover)]"
    >
      {LAYERS.map((z) => (
        <div
          key={z}
          ref={(el) => {
            layerRefs.current[z] = el;
          }}
          className="absolute inset-0 will-change-transform"
          style={{ zIndex: 300 - z, pointerEvents: "none" }}
        >
          <img
            ref={(el) => {
              imgRefs.current[z] = el;
            }}
            src={`/parallax/${z}.png`}
            alt=""
            className="w-full h-full object-cover will-change-transform"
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
function useEntrance(imgRefs: React.MutableRefObject<Record<number, HTMLImageElement | null>>) {
  const started = useRef(false);
  useGsapOnce(() => {
    // Order so the front-most layer (140) leads; each rises from below the section.
    const ordered = [...LAYERS].sort((a, b) => a - b);
    gsap.fromTo(
      ordered.map((z) => imgRefs.current[z]).filter(Boolean) as HTMLImageElement[],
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
    return () => {
      gsap.killTweensOf(ordered.map((z) => imgRefs.current[z]).filter(Boolean) as HTMLImageElement[]);
    };
  }, started);
}

// Distance each layer travels up on load (roughly full viewport height).
function sectionHeight(): number {
  return typeof window !== "undefined" ? window.innerHeight : 800;
}

function useParallax(
  sectionRef: React.RefObject<HTMLElement | null>,
  layerRefs: React.MutableRefObject<Record<number, HTMLDivElement | null>>
) {
  const started = useRef(false);
  useGsapOnce(() => {
    const st = ScrollTrigger.create({
      trigger: sectionRef.current,
      start: "top top",
      end: "bottom top",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        for (const z of LAYERS) {
          const el = layerRefs.current[z];
          if (el) gsap.set(el, { y: -SPEED[z] * p });
        }
      },
    });
    return () => st.kill();
  }, started);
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
