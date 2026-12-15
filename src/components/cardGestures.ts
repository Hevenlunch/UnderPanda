import { dragOffset, releaseIndex } from "../railLayout";

interface Drag {
  id: number;
  x: number;
  y: number;
  index: number;
  left: number;
  moved: boolean;
  lastX: number;
  lastTime: number;
  velocity: number;
}

export function attachCardGestures(
  rail: HTMLElement,
  stops: () => number[],
  current: () => number,
  sync: () => void,
) {
  let frame = 0;
  let drag: Drag | undefined;
  let suppressClick = false;
  let lastWheel = -Infinity;
  let wheelDistance = 0;
  let stepped = false;
  const controller = new AbortController();
  const options = {signal: controller.signal};

  const place = (left: number) => {
    rail.scrollLeft = left;
    sync();
  };
  const go = (index: number, instant = false) => {
    const to = stops()[index];
    if (to === undefined) return;
    cancelAnimationFrame(frame);
    const from = rail.scrollLeft;
    const gap = to - from;
    if (instant || Math.abs(gap) < 1 || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      place(to);
      return;
    }
    const started = performance.now();
    const duration = Math.min(415, 250 + Math.abs(gap) * .55);
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - started) / duration));
      place(from + gap * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  };

  rail.classList.add("has-card-gestures");
  rail.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    suppressClick = false;
    if (!stops().length) return;
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY, index: current(),
      left: rail.scrollLeft, moved: false, lastX: event.clientX, lastTime: event.timeStamp, velocity: 0,
    };
  }, options);

  rail.addEventListener("pointermove", event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = drag.x - event.clientX;
    if (!drag.moved) {
      const dy = Math.abs(drag.y - event.clientY);
      if (Math.max(Math.abs(dx), dy) < 7) return;
      if (Math.abs(dx) <= dy * 1.1) {
        drag = undefined;
        return;
      }
      drag.moved = suppressClick = true;
      cancelAnimationFrame(frame);
      rail.setPointerCapture(event.pointerId);
    }
    const delta = event.timeStamp - drag.lastTime;
    if (delta > 0) drag.velocity = (drag.lastX - event.clientX) / delta;
    drag.lastX = event.clientX;
    drag.lastTime = event.timeStamp;
    const points = stops();
    if (points[drag.index] === undefined) {
      drag = undefined;
      return;
    }
    const target = points[drag.index + Math.sign(dx)] ?? points[drag.index];
    const span = Math.abs(target - points[drag.index]);
    const offset = dragOffset(dx, span);
    const left = drag.left + offset;
    place(dx > 0 ? Math.min(target, left) : Math.max(target, left));
  }, options);

  const release = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return;
    const start = drag;
    drag = undefined;
    if (!start.moved) return;
    const speed = event.timeStamp - start.lastTime < 90 ? start.velocity : 0;
    const next = event.type === "pointerup"
      ? releaseIndex(start.index, stops(), start.x - event.clientX, speed)
      : start.index;
    go(next);
  };
  rail.addEventListener("pointerup", release, options);
  rail.addEventListener("pointercancel", release, options);
  rail.addEventListener("lostpointercapture", event => {
    // On touch, taking capture from a child image also bubbles its loss to the rail.
    if (event.target === rail) release(event);
  }, options);
  rail.addEventListener("click", event => {
    if (!suppressClick || !event.detail) return;
    suppressClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, {...options, capture:true});

  // Horizontal trackpad momentum often sends many wheel events for the same stroke.
  rail.addEventListener("wheel", event => {
    if (!stops().length || event.ctrlKey || event.metaKey) return;
    if (!event.shiftKey && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    const delta = event.deltaX || (event.shiftKey ? event.deltaY : 0);
    if (!delta) return;
    event.preventDefault();
    if (event.timeStamp - lastWheel > 145) {
      wheelDistance = 0;
      stepped = false;
    }
    lastWheel = event.timeStamp;
    wheelDistance += delta * (event.deltaMode === 0 ? 1 : 20);
    if (stepped || Math.abs(wheelDistance) < 12) return;
    stepped = true;
    go(current() + Math.sign(wheelDistance));
  }, {...options, passive:false});

  return {
    go,
    destroy() {
      controller.abort();
      cancelAnimationFrame(frame);
      rail.classList.remove("has-card-gestures");
    },
  };
}
