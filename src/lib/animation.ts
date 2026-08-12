import gsap from "gsap";

export function pressEffect(el: HTMLElement) {
  gsap.fromTo(
    el,
    { scale: 0.94 },
    {
      scale: 1,
      duration: 0.25,
      ease: "back.out(2.5)",
      overwrite: "auto",
    }
  );
}

export function pulseGlow(el: HTMLElement) {
  gsap.fromTo(
    el,
    { boxShadow: "0 0 0 0 var(--color-accent)" },
    {
      boxShadow: "0 0 0 6px transparent",
      duration: 0.5,
      ease: "power2.out",
    }
  );
}

export function slideDown(el: HTMLElement) {
  gsap.fromTo(
    el,
    { height: 0, opacity: 0, y: -6 },
    {
      height: "auto",
      opacity: 1,
      y: 0,
      duration: 0.28,
      ease: "power3.out",
    }
  );
}

export function slideUp(el: HTMLElement) {
  gsap.to(el, {
    height: 0,
    opacity: 0,
    y: -6,
    duration: 0.2,
    ease: "power3.in",
    onComplete: () => {
      gsap.set(el, { clearProps: "all" });
    },
  });
}

export function popIn(el: HTMLElement) {
  gsap.fromTo(
    el,
    { opacity: 0, scale: 0.92, y: 6 },
    {
      opacity: 1,
      scale: 1,
      y: 0,
      duration: 0.3,
      ease: "power3.out",
    }
  );
}

export function fadeIn(el: HTMLElement, delay = 0) {
  gsap.fromTo(
    el,
    { opacity: 0, y: 8 },
    {
      opacity: 1,
      y: 0,
      duration: 0.4,
      delay,
      ease: "power2.out",
    }
  );
}

export function staggerIn(els: HTMLElement[], base = 0.03) {
  gsap.fromTo(
    els,
    { opacity: 0, y: 10 },
    {
      opacity: 1,
      y: 0,
      duration: 0.35,
      stagger: base,
      ease: "power2.out",
    }
  );
}
