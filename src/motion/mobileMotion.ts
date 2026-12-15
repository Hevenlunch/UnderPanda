// Never hide content while waiting for JS. The observer detaches after each entrance.
export function startMobileMotion(root: HTMLElement) {
  if (!("IntersectionObserver" in window) || !Element.prototype.animate) return;
  const running = new Set<Animation>();
  const play = (target: Element, distance: number, delay = 0) => {
    const motion = target.animate([
      {opacity:0.28, transform:"translateY(" + distance + "px)"},
      {opacity:1, transform:"translateY(0)"}
    ], {duration:400, delay, easing:"cubic-bezier(.2,.72,.25,1)", fill:"backwards"});
    running.add(motion);
    motion.onfinish = motion.oncancel = () => { running.delete(motion); };
  };
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const target = entry.target;
      observer.unobserve(target);
      // Skip content already past the reader or reached by a long jump.
      if (entry.boundingClientRect.top < 0) continue;
      if (target.matches(".route-line")) {
        target.querySelectorAll(".route-node").forEach((node, i) => play(node, 8, Math.min(i, 7) * 32));
      } else if (target.matches(".section-heading")) {
        Array.from(target.children).forEach((child, i) => play(child, 14, i * 48));
      } else {
        play(target, 16);
      }
    }
  }, {rootMargin:"0px 0px -36px 0px"});
  const targets = root.querySelectorAll(
    "main .section-heading, .about-story, .current-card, .trait-grid, .photography-section .photo-wall, " +
    ".hobbies-section .rail, .route-line, .travel-section .rail, .work-grid, .contact-grid, .community-stats"
  );
  targets.forEach(target => observer.observe(target));
  return () => {
    observer.disconnect();
    running.forEach(motion => motion.cancel());
  };
}
