import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useDialog } from "./useDialog";

export interface LightboxItem {
  id?: string;
  title: string;
  image: string;
  caption: string;
  note?: string;
}

interface LightboxProps {
  items: LightboxItem[];
  index: number | null;
  onClose: () => void;
  onChange: (index: number) => void;
  showDetails?: boolean;
  photoLabel?: string;
  related?: { name:string; open:()=>void };
}

export function Lightbox({
  items,
  index,
  onClose,
  onChange,
  showDetails = true,
  related,
  photoLabel = "PHOTO",
}: LightboxProps) {
  const image = useRef<HTMLImageElement>(null);
  const origin = useRef<HTMLImageElement|null>(null);
  const touch = useRef<{x:number;y:number}|null>(null);
  const [failed,setFailed] = useState(false);
  const [retry,setRetry] = useState(0);
  const closing=useRef(false);
  const animate = (exit=false) => {
    const img=image.current, source=origin.current;
    if (!source || !img || !source.isConnected || !img.complete ||
      matchMedia("(prefers-reduced-motion:reduce)").matches || (source.dataset.source ?? source.getAttribute("src")) !== img.getAttribute("src")) return;
    const a=source.getBoundingClientRect(), b=img.getBoundingClientRect();
    if (!a.width || !b.width || a.top>innerHeight || a.bottom<0)return;
    const dx=a.x+a.width/2-b.x-b.width/2, dy=a.y+a.height/2-b.y-b.height/2;
    const scale=Math.min(a.width/b.width,a.height/b.height);
    const frames=[{transform:"translate("+dx+"px,"+dy+"px) scale("+scale+")"},{transform:"none"}];
    return img.animate(exit?frames.reverse():frames,{duration:exit?200:345,easing:"cubic-bezier(.22,.75,.25,1)",fill:"backwards"});
  };
  const close=()=>{
    if(closing.current)return;
    const motion=animate(true);
    if (!motion) return onClose();
    closing.current=true;
    motion.finished.then(onClose,()=>{closing.current=false;});
  };
  const dialog=useDialog<HTMLDivElement>(index!==null,close);
  useLayoutEffect(()=>{
    closing.current=false;
    if(index===null){origin.current=null;return;}
    const src=items[index]?.image;
    origin.current=Array.from(document.querySelectorAll<HTMLImageElement>("img[data-full-photo]"))
      .find(el => {
        if ((el.dataset.source ?? el.getAttribute("src")) !== src) return false;
        const rect = el.getBoundingClientRect();
        return rect.bottom > 0 && rect.top < innerHeight && rect.left < innerWidth && rect.right > 0;
      }) ?? null;
    if(image.current?.complete)animate();
  },[index===null]);
  useEffect(()=>{setFailed(false);},[index]);
  useEffect(() => {
    if (index === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (closing.current || !items.length)return;
      if (event.key === "ArrowLeft") onChange((index - 1 + items.length) % items.length);
      if (event.key === "ArrowRight") onChange((index + 1) % items.length);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [index, items.length, onChange, onClose]);

  if (index === null || !items[index]) return null;
  const item = items[index];
  const warmNeighbors = () => {
    setFailed(false);
    const conn=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection;
    if (conn?.saveData || conn?.effectiveType?.includes("2g")) return;
    const neighbors = new Set([
      items[(index + items.length - 1) % items.length]?.image,
      items[(index + 1) % items.length]?.image,
    ]);
    for (const url of neighbors) {
      if (!url || url === item.image) continue;
      const image = new Image();
      image.fetchPriority = "low";
      image.src = url;
    }
  };

  return (
    <div
      className={`lightbox${showDetails ? "" : " is-plain"}`}
      ref={dialog}
      onClick={event=>{if(event.target===event.currentTarget)close();}}
      onTouchStart={event=>{
        const t=event.touches[0];
        touch.current=event.touches.length===1 ? {x:t.clientX,y:t.clientY} : null;
      }}
      onTouchCancel={()=>{touch.current=null;}}
      onTouchEnd={event=>{
        if(!touch.current || (window.visualViewport?.scale??1)>1)return;
        const t=event.changedTouches[0];
        const dx=t.clientX-touch.current.x,dy=t.clientY-touch.current.y;
        touch.current=null;
        if(Math.abs(dx)>50 && Math.abs(dx)>1.5*Math.abs(dy))onChange((index+(dx<0?1:-1)+items.length)%items.length);
      }}
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
    >
      <button className="overlay-close lightbox-close" onClick={close} aria-label="关闭图片">
        ×
      </button>
      <button
        className="lightbox-nav lightbox-prev"
        onClick={() => onChange((index - 1 + items.length) % items.length)}
        aria-label="上一张"
      >
        ←
      </button>
      <div className="lightbox-frame">
        <img key={item.image+retry} ref={image} onError={()=>setFailed(true)} src={item.image} onLoad={warmNeighbors} fetchPriority="high" alt={item.title} loading="eager" decoding="async" draggable={false} />
        {failed && <button className="retry-photo" onClick={()=>setRetry(retry+1)}>图片加载失败，点击重试</button>}
        {showDetails && (
          <div className="lightbox-caption">
            <div>
              <span>{photoLabel} {String(index + 1).padStart(2, "0")}</span>
              <h3>{item.title}</h3>
            </div>
            <div aria-live="polite">
              <p>{item.caption}</p>
              {item.note && <small>{item.note}</small>}
              {related && <button className="related-trip" onClick={related.open}>去{related.name}继续看 →</button>}
            </div>
          </div>
        )}
      </div>
      <button
        className="lightbox-nav lightbox-next"
        onClick={() => onChange((index + 1) % items.length)}
        aria-label="下一张"
      >
        →
      </button>
      <span className="lightbox-counter">
        {String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
      </span>
    </div>
  );
}
