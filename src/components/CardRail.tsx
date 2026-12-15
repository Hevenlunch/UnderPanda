import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { attachCardGestures } from "./cardGestures";
import { railPosition } from "../railLayout";

interface CardRailProps {
  kind: "hobby" | "city";
  count: number;
  children: ReactNode;
  active?: number;
  onActive?: (index: number) => void;
}

const labels = { hobby: "爱好卡片", city: "城市卡片" };
const digits = (n: number) => String(n).padStart(2, "0");

function RailArrow({back = false}) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 12h16m-7-7 7 7-7 7" transform={back ? "rotate(180 12 12)" : undefined} />
  </svg>;
}

export function CardRail({kind, count, children, active, onActive}: CardRailProps) {
  const rail = useRef<HTMLDivElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  const stops = useRef<number[]>([]);
  const nearest = useRef(active ?? 0);
  const [current, setCurrent] = useState(nearest.current);
  const name = labels[kind];
  const controls = useRef<ReturnType<typeof attachCardGestures> | null>(null);

  useLayoutEffect(() => {
    const element = rail.current;
    if (!element) return;
    // Only the marker moves on every scroll event. Update React and the route at the midpoint.
    const sync = () => {
      if (!stops.current.length) return;
      const position = railPosition(element.scrollLeft, stops.current);
      if (marker.current) marker.current.style.transform = "translateX(" + position * 100 + "%)";
      const index = Math.round(position);
      if (nearest.current === index) return;
      nearest.current = index;
      setCurrent(index);
      onActive?.(index);
    };
    const gestures = attachCardGestures(element, () => stops.current, () => nearest.current, sync);
    controls.current = gestures;
    const measure = () => {
      const limit = element.scrollWidth - element.clientWidth;
      const cards = Array.from(element.children) as HTMLElement[];
      if (!cards.length || limit <= 0) {
        stops.current = [];
        return;
      }
      const start = cards[0].offsetLeft;
      stops.current = cards.map((card, index) =>
        index === cards.length - 1 ? limit : Math.min(limit, card.offsetLeft - start)
      );
      // Preserve the visible group when rotating or opening a photo.
      const keep = Math.min(nearest.current, cards.length - 1);
      gestures.go(keep, true);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);
    element.addEventListener("scroll", sync, {passive:true});
    return () => {
      gestures.destroy();
      controls.current = null;
      observer.disconnect();
      element.removeEventListener("scroll", sync);
    };
  }, [count, onActive]);

  const go = (index: number, instant = false) => controls.current?.go(index, instant);

  // External navigation (e.g. the travel map) selects the underlying page.
  useLayoutEffect(() => {
    if (active === undefined || active === nearest.current) return;
    nearest.current = active;
    setCurrent(active);
    go(active, true);
  }, [active]);

  return (
    <div className="rail">
      <div ref={rail} className={kind + "-grid card-rail"} role="group" aria-label={name}
        onKeyDown={event => {
          if (!stops.current.length || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
          event.preventDefault();
          const next = Math.min(count - 1, Math.max(0, current + (event.key === "ArrowLeft" ? -1 : 1)));
          const page = rail.current?.children[next] as HTMLElement | undefined;
          go(next);
          (page?.querySelector("button") ?? page)?.focus({preventScroll:true});
        }}>
        {children}
      </div>
      {count > 1 && <div className="rail-tools">
        <span className="rail-count" aria-live="polite" aria-atomic="true">
          <b>{digits(current + 1)}</b><small> / {digits(count)}</small>
        </span>
        <div className="rail-meter" style={{"--steps":count} as CSSProperties}>
          <div className="rail-track" aria-hidden="true">
            {Array.from({length:count}, (_, i) => <i key={i} />)}
            <span ref={marker} className="rail-marker" />
          </div>
          <input type="range" min="0" max={count-1} step="1" value={current}
            aria-label={name + "进度"} aria-valuetext={"第 " + (current + 1) + " 张，共 " + count + " 张"}
            onChange={event => go(event.currentTarget.valueAsNumber, true)} />
        </div>
        <button onClick={() => go(current - 1)} disabled={current === 0} aria-label={"上一张"+name}>
          <RailArrow back />
        </button>
        <button onClick={() => go(current + 1)} disabled={current >= count - 1} aria-label={"下一张"+name}>
          <RailArrow />
        </button>
      </div>}
    </div>
  );
}
