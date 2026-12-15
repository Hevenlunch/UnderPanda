import { gsap, ScrollTrigger } from "./gsap";

const EASE_OUT = "power3.out";

function revealHeading(heading: HTMLElement) {
  const kicker = heading.querySelector<HTMLElement>(".eyebrow");
  const title = heading.querySelector<HTMLElement>("[data-motion-title], h2");
  const note = heading.querySelector<HTMLElement>("[data-motion-note], .section-note");

  if (!title) return;

  const timeline = gsap.timeline({
    scrollTrigger: {
      trigger: heading,
      start: "top 86%",
      once: true,
    },
  });

  if (kicker) {
    timeline.fromTo(
      kicker,
      { autoAlpha: 0, x: -14 },
      { autoAlpha: 1, x: 0, duration: 0.42, ease: EASE_OUT },
      0,
    );
  }

  timeline.fromTo(
    title,
    { autoAlpha: 0, y: 24 },
    { autoAlpha: 1, y: 0, duration: 0.62, ease: EASE_OUT },
    kicker ? 0.08 : 0,
  );

  if (note) {
    timeline.fromTo(
      note,
      { autoAlpha: 0, y: 18 },
      { autoAlpha: 1, y: 0, duration: 0.5, ease: EASE_OUT },
      0.18,
    );
  }
}

function revealItems(
  trigger: HTMLElement,
  items: HTMLElement[],
  options: {
    stagger?: number;
    y?: number;
    x?: number;
    scale?: number;
    start?: string;
    imageScale?: boolean;
  } = {},
) {
  if (items.length === 0) return;

  const { stagger = 0.06, y = 24, start = "top 86%" } = options;

  gsap.fromTo(
    items,
    { autoAlpha: 0, y },
    {
      autoAlpha: 1,
      y: 0,
      duration: 0.48,
      ease: EASE_OUT,
      stagger: Math.min(stagger, 0.08),
      scrollTrigger: {
        trigger,
        start,
        once: true,
      },
    },
  );
}

function createScrollMotion(root: HTMLElement) {
  if (window.matchMedia("(max-width: 900px), (pointer: coarse)").matches) return;
  root.querySelectorAll<HTMLElement>("[data-motion-heading]").forEach(revealHeading);

  const aboutGrid = root.querySelector<HTMLElement>(".about-grid");
  const aboutStory = root.querySelector<HTMLElement>(".about-story");
  const currentCard = root.querySelector<HTMLElement>(".current-card");
  const traitGrid = root.querySelector<HTMLElement>(".trait-grid");
  const traitCards = Array.from(root.querySelectorAll<HTMLElement>(".trait-card"));
  const hobbyGrid = root.querySelector<HTMLElement>(".hobby-grid");
  const hobbyCards = Array.from(root.querySelectorAll<HTMLElement>(".hobby-card"));
  const cityGrid = root.querySelector<HTMLElement>(".city-grid");
  const cityCards = Array.from(root.querySelectorAll<HTMLElement>(".city-card"));
  const workGrid = root.querySelector<HTMLElement>(".work-grid");
  const workColumns = workGrid
    ? Array.from(workGrid.children).filter((child): child is HTMLElement => child instanceof HTMLElement)
    : [];
  const contactGrid = root.querySelector<HTMLElement>(".contact-grid");
  const contactLinks = Array.from(root.querySelectorAll<HTMLElement>(".contact-links a"));
  const footer = root.querySelector<HTMLElement>(".site-footer");

  if (aboutGrid && aboutStory) {
    const paragraphs = Array.from(aboutStory.querySelectorAll<HTMLElement>("p"));
    if (paragraphs.length > 0) {
      gsap.fromTo(
        paragraphs,
        { x: -28, y: 16 },
        {
          x: 0,
          y: 0,
          duration: 0.9,
          ease: EASE_OUT,
          stagger: 0.09,
          scrollTrigger: { trigger: aboutGrid, start: "top 78%", once: true },
        },
      );
    }
  }

  if (currentCard && aboutGrid) {
    gsap.fromTo(
      currentCard,
      { x: 46, scale: 0.985 },
      {
        x: 0,
        scale: 1,
        duration: 1.06,
        ease: EASE_OUT,
        scrollTrigger: { trigger: aboutGrid, start: "top 74%", once: true },
      },
    );
  }

  if (traitGrid) {
    revealItems(traitGrid, traitCards, { stagger: 0.12, y: 62, imageScale: false });
  }

  if (hobbyGrid) {
    revealItems(hobbyGrid, hobbyCards, { stagger: 0.14, y: 72 });
  }

  if (cityGrid) {
    revealItems(cityGrid, cityCards, { stagger: 0.12, y: 68, start: "top 82%" });
  }

  if (workGrid && workColumns.length > 0) {
    revealItems(workGrid, workColumns, { stagger: 0.12, y: 50, imageScale: false });
  }

  if (contactGrid) {
    const lead = Array.from(contactGrid.children).filter(
      (child): child is HTMLElement => child instanceof HTMLElement,
    );
    revealItems(contactGrid, lead, { stagger: 0.14, y: 54, imageScale: false });

    if (contactLinks.length > 0) {
      gsap.fromTo(
        contactLinks,
        { scaleY: 0.9, x: -34, transformOrigin: "0% 100%" },
        {
          scaleY: 1,
          x: 0,
          duration: 0.86,
          ease: EASE_OUT,
          stagger: 0.09,
          scrollTrigger: { trigger: contactGrid, start: "top 76%", once: true },
        },
      );
    }
  }

  if (footer) {
    gsap.fromTo(
      footer,
      { scaleY: 0.88, y: 24, transformOrigin: "50% 100%" },
      {
        scaleY: 1,
        y: 0,
        duration: 0.86,
        ease: EASE_OUT,
        scrollTrigger: { trigger: footer, start: "top 98%", once: true },
      },
    );
  }

  const heroImage = root.querySelector<HTMLElement>(".hero-image-wrap picture");
  const hero = root.querySelector<HTMLElement>("#home");
  if (heroImage && hero && window.innerWidth >= 769) {
    gsap.fromTo(
      heroImage,
      { yPercent: 0 },
      {
        yPercent: 1.4,
        ease: "none",
        scrollTrigger: {
          trigger: hero,
          start: "top top",
          end: "bottom top",
          scrub: 1,
          invalidateOnRefresh: true,
        },
      },
    );
  }
}

export function startScrollMotion(root: HTMLElement) {
  const context = gsap.context(() => createScrollMotion(root), root);
  ScrollTrigger.refresh();
  // Filtering the gallery changes every following trigger's position, even at the same viewport size.
  const main = root.querySelector("main");
  let frame = 0;
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => ScrollTrigger.refresh(true));
  });
  if (main) observer.observe(main);
  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    context.revert();
  };
}
