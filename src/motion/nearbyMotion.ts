type Motion = typeof import("./gsap");

export function nearbyMotion(element: HTMLElement, animate: (motion: Motion) => () => void) {
  let disposed = false;
  let revert: (() => void) | undefined;
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    void import("./gsap").then(motion => {
      if (!disposed) revert = animate(motion);
    }).catch(() => { /* The static layout remains usable. */ });
  }, { rootMargin: "300px" });
  observer.observe(element);
  return () => { disposed = true; observer.disconnect(); revert?.(); };
}
