import { useDialog } from "./useDialog";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { PhotoGallery } from "./PhotoGallery";
import { CityRatingPanel } from "./CityRating";
import type { CityRating } from "../types";

interface PasswordLock {
  password: string;
  hobbyId: string;
}

interface DetailDrawerProps {
  open: boolean;
  kicker: string;
  title: string;
  description: string;
  body?: string;
  showInlinePhoto: boolean;
  cityId?: string;
  cityRating?: CityRating;
  image: string;
  photos?: string[];
  imageMeta?: Record<string, { width: number; height: number }>;
  adaptivePhotos?: boolean;
  heroVariant?: "default" | "city";
  passwordLock?: PasswordLock;
  privateId?: string;
  hobbyId?: string;
  underneath?: boolean;
  next?: {name:string; open:()=>void};
  onPhotoClick?: (index: number,photos:string[]) => void;
  onClose: () => void;
}

export function DetailDrawer({
  open,
  kicker,
  title,
  description,
  body,
  showInlinePhoto,
  cityId,
  cityRating,
  image,
  photos: supplied = [],
  privateId, hobbyId, underneath, next,
  imageMeta = {},
  adaptivePhotos = false,
  heroVariant = "default",
  passwordLock,
  onPhotoClick,
  onClose,
}: DetailDrawerProps) {
  const [passwordInput, setPasswordInput] = useState("");
  const [unlockedHobbyId, setUnlockedHobbyId] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState(false);
  const [unlocked,setUnlocked] = useState<{id:string;detail:string;paragraphs?:string[];photos:string[]} | null>(null);
  const [loading,setLoading] = useState(false);
  const [offline,setOffline] = useState(false);
  const unlockRequest = useRef<AbortController | null>(null);
  const privateEntry = privateId && unlocked?.id===privateId ? unlocked : null;
  const photos = privateEntry?.photos ?? supplied;
  const isLocked = Boolean((privateId && !privateEntry) || (passwordLock && unlockedHobbyId !== passwordLock.hobbyId));
  const panel = useDialog<HTMLElement>(open,onClose);
  useLayoutEffect(()=>{
    if (open && panel.current) {
      panel.current.scrollTop=0;
      panel.current.querySelector<HTMLButtonElement>(".drawer-close")?.focus({preventScroll:true});
    }
  },[cityId,hobbyId,open]);
  useEffect(()=>{
    setPasswordInput("");
    setPasswordError(false);
    setOffline(false);
    setLoading(false);
    setUnlocked(null);
    setUnlockedHobbyId(null);
    return ()=>unlockRequest.current?.abort();
  },[privateId,hobbyId,open]);

  const unlockHobby = async (event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    if (loading) return;
    if (privateId) {
      const controller = new AbortController();
      unlockRequest.current=controller;
      setOffline(false);
      setLoading(true);
      try {
        const response=await fetch("/_album/"+privateId+"/entry",{
          method:"POST", headers:{"Content-Type":"application/json"}, cache:"no-store",
          body: JSON.stringify({password:passwordInput}), signal:controller.signal
        });
        if (response.status===403) {setPasswordError(true);return;}
        if(!response.ok)throw Error("album unavailable");
        const entry=await response.json();
        if (!controller.signal.aborted) setUnlocked({...entry,id:privateId});
      } catch {
        if (!controller.signal.aborted)setOffline(true);
      } finally {
        if (!controller.signal.aborted){setLoading(false);setPasswordInput("");}
      }
      return;
    }
    if (!passwordLock || passwordInput !== passwordLock.password) {
      setPasswordError(true);
      return;
    }
    setUnlockedHobbyId(passwordLock.hobbyId);
    setPasswordError(false);
    setPasswordInput("");
  };

  return (
    <div className={`drawer-layer ${open ? "is-open" : ""}`} inert={!open || underneath} aria-hidden={!open || underneath}>
      <button className="drawer-backdrop" tabIndex={-1} onClick={onClose} aria-label="关闭详情" />
      <aside ref={panel}
        className={`detail-drawer${adaptivePhotos ? " detail-drawer-wide" : ""}${heroVariant === "city" ? " detail-drawer-city" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <button className="overlay-close drawer-close" onClick={onClose} aria-label="关闭详情">
          ×
        </button>
        <div className="drawer-hero">
          {image && (
            <img
              src={image}
              alt={title}
              loading="eager"
              decoding="async"
              draggable={false}
              width={imageMeta[image]?.width}
              height={imageMeta[image]?.height}
            />
          )}
        </div>
        <div className={`drawer-content${isLocked ? " drawer-content-locked" : ""}`}>
          {isLocked && (
            <div className="drawer-lock-gate">
              <div className="drawer-lock-card">
                <span className="drawer-lock-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <rect x="5" y="10" width="14" height="11" rx="2" stroke="currentColor" strokeWidth="1.6" />
                    <path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    <circle cx="12" cy="15" r="1" fill="currentColor" />
                    <path d="M12 16v2" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  </svg>
                </span>
                <p className="eyebrow">PRIVATE / 私人内容</p>
                <h3>输入密码后继续浏览</h3>
                <p>这部分内容仅向知道密码的访客开放。</p>
                <form onSubmit={unlockHobby}>
                  <label className="sr-only" htmlFor={`hobby-password-${hobbyId}`}>访问密码</label>
                  <input
                    id={`hobby-password-${hobbyId}`}
                    type="password"
                    autoComplete="current-password"
                    placeholder="请输入访问密码"
                    value={passwordInput}
                    onChange={(event) => {
                      setPasswordInput(event.target.value);
                      setPasswordError(false);
                    }}
                    aria-invalid={passwordError}
                    aria-describedby={passwordError ? "hobby-password-error" : undefined}
                    required
                  />
                  <button type="submit" disabled={loading}>{loading?"验证中…":"解锁查看"}</button>
                </form>
                {offline && <span className="drawer-lock-error" role="alert">相册暂时无法连接，请稍后再试。</span>}
                {passwordError && <span id="hobby-password-error" className="drawer-lock-error" role="alert">密码不正确，请再试一次。</span>}
              </div>
            </div>
          )}
          {!isLocked && <>
          <p className="eyebrow">{kicker}</p>
          <h2>{title}</h2>
          <p className="drawer-description">{description}</p>
          {privateEntry && <p className="drawer-description">{[privateEntry.detail,...(privateEntry.paragraphs??[])].join("\n\n")}</p>}
          {body?.split(/\n\s*\n/).filter(Boolean).map((text,i)=><div key={i}>
            <p className="drawer-description">{text}</p>
            {showInlinePhoto && i===0 && photos.length>3 && <button className="postcard" onClick={()=>onPhotoClick?.(0,photos)}>
              <img src={photos[0]} loading="lazy" decoding="async" alt={title+" · 随记配图"}/>
            </button>}
          </div>)}
          {heroVariant === "city" && <CityRatingPanel key={cityId} rating={cityRating} />}
          {!!photos.length && <h3 className="album-count">相册 <small>{photos.length} 张</small></h3>}
          {photos.length > 0 && adaptivePhotos ? (
            <div className="drawer-adaptive-gallery">
              <PhotoGallery
                items={photos.map((photo, index) => ({
                  id: `drawer-photo-${index}-${photo}`,
                  image: photo,
                  title: `${title} 照片 ${index + 1}`,
                }))}
                imageMeta={imageMeta}
                drawerColumns={3}
                onOpen={index=>onPhotoClick?.(index,photos)}
                showOverlay={false}
                variant="drawer"
              />
            </div>
          ) : photos.length > 0 ? (
            <div className="drawer-gallery">
              {photos.map((photo, index) => (
                <img key={`${photo}-${index}`} src={photo} alt={`${title} ${index + 1}`} loading="lazy" decoding="async" draggable={false} />
              ))}
            </div>
          ) : null}
          {next && <button className="next-city" onClick={next.open}><small>下一站</small><span>{next.name} →</span></button>}
          </>}
        </div>
      </aside>
    </div>
  );
}

