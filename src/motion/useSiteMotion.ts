import { useEffect, useLayoutEffect, type RefObject } from "react";
import { startMobileMotion } from "./mobileMotion";
import { createOpeningTimeline } from "./opening";

export function useSiteMotion(rootRef: RefObject<HTMLElement | null>, enabled: boolean) {
  useLayoutEffect(() => {
    const root = rootRef.current;
    const page = document.documentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    if (!root || !enabled || !page.classList.contains("is-opening") || reduced.matches) {
      page.classList.remove("is-opening","waiting-opening");
      return;
    }
    const controller = new AbortController();
    const options = { signal: controller.signal, passive: true };
    let disposed = false;
    let started = false;
    const timeline = createOpeningTimeline(root);
    if (!timeline) {
      page.classList.remove("is-opening", "waiting-opening");
      return;
    }
    document.body.classList.add("opening-active");
    page.classList.remove("waiting-opening");
    const finish = () => {
      controller.abort();
      document.body.classList.remove("opening-active");
      page.classList.remove("is-opening");
      window.dispatchEvent(new Event("portfolio-opening-end"));
    };
    const skip = () => { started = true; timeline.progress(1); };
    const start = () => {
      if (disposed || started) return;
      started = true;
      timeline.play(0);
    };
    timeline.eventCallback("onComplete", finish);
    const hero = root.querySelector<HTMLImageElement>(".hero-image-wrap img");
    let frame = 0;
    let timeout = 0;
    if (hero && (!hero.complete || !hero.naturalWidth)) {
      if (typeof hero.decode === "function") {
        void hero.decode().then(start, start);
        timeout = window.setTimeout(start, 720);
      } else {
        timeout = window.setTimeout(start, 420);
      }
    } else {
      frame = window.requestAnimationFrame(start);
    }
    window.addEventListener("pointerdown", skip, options);
    window.addEventListener("keydown", event => {
      if (["Enter", " ", "Escape", "Tab"].includes(event.key)) skip();
    }, options);
    reduced.addEventListener("change",skip,options);
    return () => {
      disposed = true;
      controller.abort();
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      document.body.classList.remove("opening-active");
      timeline.revert();
    };
  }, [rootRef, enabled]);

  useEffect(() => {
    const root = rootRef.current;
    if (!enabled || !root) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const compact = matchMedia("(max-width: 900px), (pointer: coarse)");
    let generation = 0;
    let revert: (() => void) | undefined;
    const reset = () => {
      generation++;
      revert?.();
      revert = undefined;
    };
    const start = async () => {
      reset();
      if (reduced.matches || document.documentElement.classList.contains("is-opening")) return;
      if (compact.matches) {
        revert = startMobileMotion(root);
        return;
      }
      const ticket = generation;
      try {
        const { startScrollMotion } = await import("./scrollMotion");
        if (generation === ticket) revert = startScrollMotion(root);
      } catch {
        // Leave all sections readable when the optional desktop effects cannot load.
      }
    };
    window.addEventListener("portfolio-opening-end", start, {once:true});
    compact.addEventListener("change", start);
    reduced.addEventListener("change", start);
    void start();
    return () => {
      reset();
      compact.removeEventListener("change", start);
      reduced.removeEventListener("change", start);
      window.removeEventListener("portfolio-opening-end", start);
    };
  }, [rootRef, enabled]);
}
