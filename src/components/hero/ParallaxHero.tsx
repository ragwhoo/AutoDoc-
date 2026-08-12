"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";

const LAYERS = [139, 140, 141, 142, 143, 144];
// Front-to-back stacking order (index 0 = frontmost).
// 141 sits behind 140.
const ORDER = [144, 143, 142, 140, 141, 139];
const BG = 139;
const FRONT = [144, 143, 142, 140, 141];

function layerZ(z: number): number {
  return ORDER.length - ORDER.indexOf(z);
}

export function ParallaxHero({ children }: { children?: React.ReactNode }) {
  const imgRefs = useRef<Record<number, HTMLImageElement | null>>({});
  const pathname = usePathname();

  useEntrance(imgRefs, pathname);
  useFloating(imgRefs, pathname);

  return (
    <section className="relative min-h-screen overflow-hidden bg-[var(--color-surface-hover)]">
      {LAYERS.map((z) => (
        <div
          key={z}
          className="absolute inset-0"
          style={{ zIndex: layerZ(z), pointerEvents: "none" }}
        >
          <img
            ref={(el) => {
              imgRefs.current[z] = el;
            }}
            src={z === BG ? "/newbg.png" : `/parallax1/${z}.png`}
            alt=""
            className="w-full h-full object-cover"
            style={z === BG ? { imageRendering: "auto", WebkitFontSmoothing: "antialiased" } : undefined}
            draggable={false}
          />
          {z === BG && (
            <div
              className="absolute inset-0"
              style={{
                background:
                  "linear-gradient(to bottom, transparent 0%, transparent 60%, #fdfcfa 100%)",
              }}
            />
          )}
        </div>
      ))}

      {/* Content sits above all parallax layers */}
      <div className="relative z-[200] flex min-h-screen flex-col items-center justify-center px-8 py-16 text-center -mt-20">
        {children}
      </div>
    </section>
  );
}

// Layers are always visible; the entrance animates them up from below the
// bottom of the hero on load. The background (146) is static. Replays whenever
// the route changes so navigation to home (e.g. after login) replays it.
function useEntrance(
  imgRefs: React.MutableRefObject<Record<number, HTMLImageElement | null>>,
  pathname: string | null
) {
  const prevPath = useRef<string | null>(null);

  useEffect(() => {
    const wasOnHome = prevPath.current === "/";
    prevPath.current = pathname;

    // Play on the home route: on initial mount, or whenever we navigate to "/".
    if (pathname !== "/") return;
    if (wasOnHome) return; // already on home, no replay

    const front = FRONT
      .map((z) => imgRefs.current[z])
      .filter(Boolean) as HTMLImageElement[];
    const bg = imgRefs.current[BG];

    // Animate foreground position (always visible); fade the background in.
    gsap.fromTo(
      front,
      { y: () => sectionHeight() },
      { y: 0, duration: 1.1, ease: "power3.out", stagger: 0.08, delay: 0.1 }
    );
    if (bg) {
      gsap.fromTo(bg, { opacity: 0 }, { opacity: 1, duration: 1.8, ease: "power2.out", delay: 0.2 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, imgRefs]);
}

// Distance each layer travels up on load (roughly full viewport height).
function sectionHeight(): number {
  return typeof window !== "undefined" ? window.innerHeight : 800;
}

// Gentle continuous floating animation for foreground layers 141-144.
function useFloating(
  imgRefs: React.MutableRefObject<Record<number, HTMLImageElement | null>>,
  pathname: string | null
) {
  const started = useRef(false);

  useEffect(() => {
    if (pathname !== "/") return;
    if (started.current) return;
    started.current = true;

    const targets = [141, 142, 143, 144]
      .map((z) => imgRefs.current[z])
      .filter(Boolean) as HTMLImageElement[];

    targets.forEach((el, i) => {
      gsap.to(el, {
        y: 12 + (i % 2) * 6,
        duration: 3.2 + i * 0.4,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
        delay: 1.4,
      });
    });

    return () => {
      gsap.killTweensOf(targets);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, imgRefs]);
}
