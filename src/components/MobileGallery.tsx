import { useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { balancedRows, photoGap } from "../photoRows";
import type { PhotographyItem, ImageMeta } from "../types";

const query = "(max-width: 900px)";
const subscribe = (notify: () => void) => {
  const mobile = window.matchMedia(query);
  mobile.addEventListener("change", notify);
  return () => mobile.removeEventListener("change", notify);
};

export function useMobileGallery() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

interface Props {
  photos: PhotographyItem[];
  imageMeta?: Record<string, ImageMeta>;
  selected: number | null;
  onOpen: (index: number) => void;
}

export function MobileGallery({photos, imageMeta = {}, selected, onOpen}: Props) {
  const viewport = useRef<HTMLDivElement>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);
  const ratios = useMemo(() => photos.map(photo => {
    const meta = imageMeta[photo.image];
    if (meta && meta.width > 0 && meta.height > 0) return meta.width / meta.height;
    return photo.tall ? .75 : photo.wide ? 1.6 : 4/3;
  }), [photos, imageMeta]);
  const rows = useMemo(() => balancedRows(ratios, width), [ratios, width]);

  useLayoutEffect(() => {
    const wall = viewport.current;
    const bar = indicator.current;
    if (!wall || !bar) return;
    const track = () => {
      bar.style.transform = "translateY(" + (100 * wall.scrollTop / wall.clientHeight) + "%)";
    };
    const measure = () => {
      setWidth(wall.clientWidth);
      bar.hidden = wall.scrollHeight <= wall.clientHeight + 1;
      bar.style.height = (100 * wall.clientHeight / Math.max(1, wall.scrollHeight)) + "%";
      track();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wall);
    observer.observe(wall.firstElementChild!);
    wall.addEventListener("scroll", track, {passive:true});
    return () => {
      observer.disconnect();
      wall.removeEventListener("scroll", track);
    };
  }, []);

  useLayoutEffect(() => {
    // Follow the selected image when the lightbox crosses rows, without moving the outer page.
    const wall = viewport.current;
    if (!wall || selected === null) return;
    const row = wall.querySelectorAll<HTMLButtonElement>("button")[selected]?.parentElement;
    if (!row) return;
    const bottom = row.offsetTop + row.offsetHeight;
    if (row.offsetTop < wall.scrollTop) wall.scrollTop = row.offsetTop;
    else if (bottom > wall.scrollTop + wall.clientHeight) wall.scrollTop = bottom - wall.clientHeight;
  }, [selected, rows]);

  return (
    <div className="photo-wall">
      <div ref={viewport} className="photo-wall-scroll" tabIndex={0} role="region" aria-label="摄影作品，上下滑动浏览">
        <div className="photo-wall-list" style={{gap:photoGap}}>
          {rows.map(({start, count, height}) => (
            <div className="photo-wall-row" style={{gap:photoGap, height}} key={photos[start].id}>
              {photos.slice(start, start + count).map((photo, index) => {
                const meta = imageMeta[photo.image];
                return (
                  <button className="photo-card" key={photo.id} aria-label={photo.title}
                    style={{flexGrow:ratios[start + index]}} onClick={() => onOpen(start + index)}>
                    <img src={meta?.thumbnail ?? photo.image} data-full-photo={photo.id} data-source={photo.image}
                      alt="" loading="lazy" decoding="async" draggable={false} width={meta?.width} height={meta?.height}
                      onError={event => {
                        if (event.currentTarget.getAttribute("src") !== photo.image) event.currentTarget.src = photo.image;
                      }} />
                    <span className="photo-overlay"><strong>{photo.title}</strong></span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <span className="wall-position" ref={indicator} aria-hidden="true" hidden />
    </div>
  );
}
