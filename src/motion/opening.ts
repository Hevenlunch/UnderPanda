import { gsap } from "gsap";

// Keep the published UNDER PANDA timeline independent of section animations.
const EASE_OUT = "power3.out";
const EASE_MASK = "power4.inOut";

export function createOpeningTimeline(root: HTMLElement) {
  const opening = root.querySelector<HTMLElement>(".site-opening");
  if (!opening) return null;
  const openingCurtain = opening.querySelector<HTMLElement>(".site-opening__curtain");

  const header = root.querySelector<HTMLElement>(".site-header");
  const openingIndex = opening.querySelector<HTMLElement>(".site-opening__index");
  const openingName = opening.querySelector<HTMLElement>(".site-opening__name");
  const openingRule = opening.querySelector<HTMLElement>(".site-opening__rule");
  const openingCn = opening.querySelector<HTMLElement>(".site-opening__cn");
  const heroImageWrap = root.querySelector<HTMLElement>(".hero-image-wrap");
  const heroImage = root.querySelector<HTMLElement>(".hero-image-wrap img");
  const heroTitles = Array.from(
    root.querySelectorAll<HTMLElement>(".hero h1, .hero-photo-title"),
  );
  const heroEyebrows = Array.from(
    root.querySelectorAll<HTMLElement>(".hero-copy .eyebrow, .hero-photo-eyebrow"),
  );
  const heroDetails = Array.from(
    root.querySelectorAll<HTMLElement>(
      ".hero-intro, .hero-actions, .hero-meta, .hero-photo-intro, .hero-photo-actions",
    ),
  );
  const scrollCue = root.querySelector<HTMLElement>(".scroll-cue");

  gsap.set(opening, { display: "block" });
  if (openingCurtain) {
    gsap.set(openingCurtain, { willChange: "transform", yPercent: 0 });
  }
  gsap.set(openingIndex, { clipPath: "inset(0% 100% 0% 0%)", x: -18 });
  gsap.set(openingName, { clipPath: "inset(100% 0% 0% 0%)", yPercent: 112 });
  gsap.set(openingRule, { scaleX: 0, transformOrigin: "left center" });
  gsap.set(openingCn, { clipPath: "inset(0% 100% 0% 0%)", x: -18 });

  if (header) {
    gsap.set(header, { clipPath: "inset(0% 0% 100% 0%)", yPercent: -36 });
  }
  if (heroImageWrap) {
    gsap.set(heroImageWrap, { clipPath: "inset(100% 0% 0% 0%)" });
  }
  if (heroImage) {
    gsap.set(heroImage, { scale: 1.09, yPercent: -0.8 });
  }
  if (heroTitles.length > 0) {
    gsap.set(heroTitles, {
      clipPath: "inset(100% 0% 0% 0%)",
      scaleX: 1.025,
      scaleY: 0.84,
      yPercent: 108,
      transformOrigin: "50% 100%",
    });
  }
  if (heroEyebrows.length > 0) {
    gsap.set(heroEyebrows, { clipPath: "inset(0% 100% 0% 0%)", x: -22 });
  }
  if (heroDetails.length > 0) {
    gsap.set(heroDetails, { clipPath: "inset(100% 0% 0% 0%)", y: 34 });
  }
  if (scrollCue) {
    gsap.set(scrollCue, { clipPath: "inset(0% 100% 0% 0%)", x: -18 });
  }

  const timeline = gsap.timeline({
    defaults: { ease: EASE_OUT },
    paused: true,
  });

  timeline
    .to(openingRule, { scaleX: 1, duration: 0.72, ease: "power3.inOut" }, 0)
    .to(openingIndex, { clipPath: "inset(0% 0% 0% 0%)", x: 0, duration: 0.66 }, 0.08)
    .to(openingName, { clipPath: "inset(0% 0% 0% 0%)", yPercent: 0, duration: 0.92 }, 0.2)
    .to(openingCn, { clipPath: "inset(0% 0% 0% 0%)", x: 0, duration: 0.68 }, 0.42)
    .to(
      opening.querySelector(".site-opening__inner"),
      { duration: 0.22, yPercent: -6, ease: "power3.inOut" },
      0.7,
    )
    .to(
      openingCurtain,
      { yPercent: -101, duration: 1.02, ease: EASE_MASK },
      0.88,
    );

  if (header) {
    timeline.to(
      header,
      { clipPath: "inset(0% 0% 0% 0%)", yPercent: 0, duration: 0.9 },
      1.02,
    );
  }
  if (heroImageWrap) {
    timeline.to(
      heroImageWrap,
      { clipPath: "inset(0% 0% 0% 0%)", duration: 1.14, ease: EASE_MASK },
      1.18,
    );
  }
  if (heroImage) {
    timeline.to(heroImage, { scale: 1.035, yPercent: 0, duration: 1.62 }, 1.18);
  }
  if (heroTitles.length > 0) {
    timeline.to(
      heroTitles,
      {
        clipPath: "inset(0% 0% 0% 0%)",
        scaleX: 1,
        scaleY: 1,
        yPercent: 0,
        duration: 1.16,
        ease: "power4.out",
        stagger: 0.06,
      },
      1.42,
    );
  }
  if (heroEyebrows.length > 0) {
    timeline.to(
      heroEyebrows,
      { clipPath: "inset(0% 0% 0% 0%)", x: 0, duration: 0.76 },
      1.5,
    );
  }
  if (heroDetails.length > 0) {
    timeline.to(
      heroDetails,
      {
        clipPath: "inset(0% 0% 0% 0%)",
        y: 0,
        duration: 0.88,
        stagger: 0.1,
      },
      1.68,
    );
  }
  if (scrollCue) {
    timeline.to(
      scrollCue,
      { clipPath: "inset(0% 0% 0% 0%)", x: 0, duration: 0.72 },
      1.92,
    );
  }

  timeline.set(opening, { display: "none" }, 2.12);
  timeline.set(
    [openingCurtain, header, heroImageWrap, heroTitles, heroEyebrows, heroDetails, scrollCue],
    { clearProps: "willChange" },
  );

  return timeline;
}
