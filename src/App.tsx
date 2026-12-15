import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { MobileGallery, useMobileGallery } from "./components/MobileGallery";
import { CardRail } from "./components/CardRail";
import { harbor } from "virtual:photo-sources";
import { heroSources } from "./heroSources";
import contentSource from "./content/site.json";
import { DetailDrawer } from "./components/DetailDrawer";
import { CommunityStats } from "./components/CommunityStats";
import { Header } from "./components/Header";
import { Lightbox, type LightboxItem } from "./components/Lightbox";
import { PhotoGallery } from "./components/PhotoGallery";
import { SiteClosed } from "./components/SiteClosed";
import { SiteOpening } from "./components/SiteOpening";
import { TravelRoute } from "./components/TravelRoute";
import { CityRatingBadge } from "./components/CityRating";
import { visualStylesCss } from "./visualSettings";
import {
  defaultTypography,
  loadTypography,
  normalizeTypography,
  saveTypography,
  typographyCssVariables,
  type TypographySettings,
} from "./typography";
import { appearanceCssVariables } from "./appearance";
import { useSiteMotion } from "./motion/useSiteMotion";
import type {
  CityItem,
  HobbyItem,
  SiteContent,
} from "./types";

const initialContent = contentSource as SiteContent;
const DevEditor = lazy(() =>
  import("./components/DevEditor").then((module) => ({ default: module.DevEditor })),
);

interface DrawerContent {
  cityId?: string;
  hobbyId?: string;
  privateId?: string;
  body?: string;
  kicker: string;
  title: string;
  description: string;
  image: string;
  photos?: string[];
  adaptivePhotos?: boolean;
  heroVariant?: "default" | "city";
  passwordLock?: { password: string; hobbyId: string };
}

interface OverlaySnapshot {
  category?: string;
  drawer?: DrawerContent | null;
  lightboxIndex?: number | null;
  hobbyLightbox?: { items: LightboxItem[]; index: number } | null;
}

function SectionHeading({
  kicker,
  title,
  note,
}: {
  kicker: string;
  title: string;
  note?: string;
}) {
  return (
    <div className="section-heading" data-motion-heading>
      <p className="eyebrow">{kicker}</p>
      <h2 data-motion-title>{title}</h2>
      {note && <p className="section-note" data-motion-note>{note}</p>}
    </div>
  );
}

function App() {
  const [content, setContent] = useState<SiteContent>(initialContent);
  const [activeCity,setActiveCity] = useState(0);
  const [visited,setVisited] = useState<string[]>([]);
  const [readMore,setReadMore] = useState(false);
  const mobileGallery = useMobileGallery();
  const [category, setCategory] = useState(initialContent.pageText.photography.all);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [drawer, setDrawer] = useState<DrawerContent | null>(null);
  const [hobbyLightbox, setHobbyLightbox] = useState<{
    items: LightboxItem[];
    index: number;
  } | null>(null);
  const overlayStateRef = useRef<OverlaySnapshot>({
    drawer,
    lightboxIndex,
    hobbyLightbox,
  });
  overlayStateRef.current = { drawer, lightboxIndex, hobbyLightbox, category };
  const stack = useRef(new Map<number,OverlaySnapshot>());
  const sequence = useRef(0);

  const overlayOpen = Boolean(drawer || lightboxIndex !== null || hobbyLightbox);

  useEffect(() => {
    document.body.classList.toggle("overlay-open", overlayOpen);
    return () => document.body.classList.remove("overlay-open");
  }, [overlayOpen]);

  useEffect(() => {
    window.history.replaceState({ ...window.history.state, upLayer: 0 }, "");
    const onPopState = (event: PopStateEvent) => {
      const snapshot = stack.current.get(event.state?.upLayer) ?? {};
      if (snapshot.category) setCategory(snapshot.category);
      overlayStateRef.current = snapshot;
      setDrawer(snapshot.drawer ?? null);
      setLightboxIndex(snapshot.lightboxIndex ?? null);
      setHobbyLightbox(snapshot.hobbyLightbox ?? null);
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);
  const [clientReady, setClientReady] = useState(false);
  useEffect(() => {
    setClientReady(true);
    if (!initialContent.typography) setTypography(loadTypography());
  }, []);
  const [typography, setTypography] = useState<TypographySettings>(() =>
    initialContent.typography ? normalizeTypography(initialContent.typography) : defaultTypography,
  );
  const editorEnabled = clientReady && Boolean(
    import.meta.env.DEV ||
      window.location.hostname === "preview.underpanda.cn" ||
      window.location.pathname.startsWith("/admin") ||
      new URLSearchParams(window.location.search).get("dev") === "1",
  );
  const [editorRequested, setEditorRequested] = useState(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.hash.slice(1)).has("oauth_token"),
  );
  useEffect(() => {
    if (!editorEnabled || editorRequested) return;
    const shortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "d") {
        event.preventDefault();
        setEditorRequested(true);
      }
    };
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [editorEnabled, editorRequested]);
  const heroCandidates = heroSources(content.profile, harbor);
  const siteEnabled = content.siteEnabled !== false;
  const siteRef = useRef<HTMLDivElement>(null);
  const appearanceStyle = useMemo(
    () => appearanceCssVariables(content.appearance),
    [content.appearance],
  );

  useSiteMotion(siteRef, siteEnabled);

  useEffect(() => {
    document.title = siteEnabled ? content.pageText.browserTitle : "抱歉，什么都没有哦";
  }, [content.pageText.browserTitle, siteEnabled]);

  useEffect(() => {
    const root = document.documentElement;
    const variables = typographyCssVariables(typography);
    for (const [name, value] of Object.entries(variables)) {
      root.style.setProperty(name, value);
    }
  }, [typography]);

  const categories = useMemo(
    () => [content.pageText.photography.all, ...content.photoCategories.filter(name =>
      content.photography.some(item => item.visible !== false && item.category === name))],
    [content.pageText.photography.all, content.photoCategories, content.photography],
  );

  const visiblePhotographyCount = useMemo(
    () => content.photography.filter((photo) => photo.visible !== false).length,
    [content.photography],
  );
  const visiblePhotos = useMemo(
    () =>
      content.photography.filter(
        (photo) =>
          photo.visible !== false &&
          (category === content.pageText.photography.all || photo.category === category),
      ),
    [category, content.pageText.photography.all, content.photography],
  );

  useEffect(() => {
    if (!categories.includes(category)) setCategory(content.pageText.photography.all);
  }, [categories, category, content.pageText.photography.all]);

  const selected = lightboxIndex===null ? undefined : visiblePhotos[lightboxIndex];
  const cityByPhoto:Record<string,string> = {
    "city-light":"shanghai", "street-corner":"shanghai", "photo-1789451828864":"qingdao",
    "photo-1791219800234":"city-1791219324769"
  };
  const related = selected && content.cities.find(c=>c.id===cityByPhoto[selected.id]);
  const nextCity = drawer?.cityId && content.cities.length>1 ?
    content.cities[(content.cities.findIndex(city=>city.id===drawer.cityId)+1)%content.cities.length] : undefined;

  const pushOverlay = (next:Partial<OverlaySnapshot>, replace=false) => {
    const snapshot = { ...overlayStateRef.current, ...next };
    const layer = replace && history.state?.upLayer ? history.state.upLayer : ++sequence.current;
    stack.current.set(layer,snapshot);
    if (!replace || !history.state?.upLayer) {
      history.pushState({...history.state,upLayer:layer},"");
    }
    overlayStateRef.current = snapshot;
    if (snapshot.category) setCategory(snapshot.category);
    setDrawer(snapshot.drawer ?? null);
    setLightboxIndex(snapshot.lightboxIndex ?? null);
    setHobbyLightbox(snapshot.hobbyLightbox ?? null);
  };

  const openGalleryPhoto = (index: number) => {
    pushOverlay({lightboxIndex: index, drawer: null, hobbyLightbox: null});
  };
  const closeTopOverlay = () => {
    if (history.state?.upLayer) { history.back(); return; }
    setDrawer(null);
    setLightboxIndex(null);
    setHobbyLightbox(null);
  };
  const showPhoto=(id:string)=>{
    const index=content.photography.filter(p=>p.visible!==false).findIndex(p=>p.id===id);
    if(index>=0)pushOverlay({category:content.pageText.photography.all,lightboxIndex:index, drawer:null,hobbyLightbox:null});
  };
  const openHobby = (hobby: HobbyItem) => {
    const paragraphs = hobby.paragraphs?.filter((paragraph) => paragraph.trim()) ?? [];
    pushOverlay({
      drawer: {
      hobbyId:hobby.id, privateId:hobby.privateId,
      kicker: content.pageText.hobbies.drawerKicker,
      title: hobby.title,
      description: [hobby.summary, hobby.detail, ...paragraphs].filter(Boolean).join("\n\n"),
      image: hobby.image,
      photos: hobby.photos,
      adaptivePhotos: true,
      passwordLock: hobby.passwordLockEnabled && hobby.password
        ? { password: hobby.password, hobbyId: hobby.id }
        : undefined,
      },
      lightboxIndex: null,
      hobbyLightbox: null,
    });
  };

  const openCity = (city: CityItem, replace=false) => {
    setActiveCity(content.cities.findIndex(item=>item.id===city.id));
    setVisited(list=>list.includes(city.id)?list:[...list,city.id]);
    const paragraphs = city.paragraphs?.filter((paragraph) => paragraph.trim()) ?? [];
    pushOverlay({
      drawer: {
      kicker: content.pageText.travel.drawerKicker,
      title: city.name,
      description: [city.date, city.note].filter(Boolean).join("\n\n"),
      body: paragraphs.join("\n\n"),
      cityId: city.id,
      image: city.image,
      photos: city.photos,
      adaptivePhotos: true,
      heroVariant: "city",
      },
      lightboxIndex: null,
      hobbyLightbox: null,
    },replace);
  };
  const surprise=()=>{
    const choices=[
      ...content.photography.filter(photo=>photo.visible!==false).map(photo=>()=>showPhoto(photo.id)),
      ...content.cities.map(city=>()=>openCity(city)),
      ...content.hobbies.filter(h=>!h.passwordLockEnabled).map(hobby=>()=>openHobby(hobby)),
    ];
    choices[Math.floor(Math.random()*choices.length)]?.();
  };

  const editorButton = (
    <button className="dev-trigger" onClick={() => setEditorRequested(true)}>DEV</button>
  );
  const devEditor = !editorEnabled ? null : editorRequested ? (
    <Suspense fallback={editorButton}>
      <DevEditor
        enabled={editorEnabled}
        content={content}
        onChange={setContent}
        typography={typography}
        onApplyTypography={setTypography}
        onSaveTypography={(next) => {
          setTypography(next);
          saveTypography(next);
        }}
      />
    </Suspense>
  ) : editorButton;

  if (!siteEnabled) {
    return (
      <>
        <SiteClosed />
        {devEditor}
      </>
    );
  }

  return (
    <div
      ref={siteRef}
      className="site"
      style={{ ...typographyCssVariables(typography), ...appearanceStyle } as CSSProperties}
    >
      <style>{visualStylesCss(content.visualStyles)}</style>
      <SiteOpening name={content.profile.name} englishName={content.profile.englishName} />
      <div inert={overlayOpen} className="journal-body">
      <Header content={content} />

      <main>
        <section id="home" className="hero page-section">
          <div className="hero-orb hero-orb-one" />
          <div className="hero-orb hero-orb-two" />
          <div className="hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">{content.profile.eyebrow}</p>
              <h1>{content.profile.title}</h1>
              <p className="hero-intro">{content.profile.intro}</p>
              <div className="hero-actions">
                <button
                  className="button"
                  onClick={() =>
                    document
                      .getElementById("photography")
                      ?.scrollIntoView({ behavior: "auto", block: "start" })
                  }
                >
                  {content.pageText.actions.viewPhotos}
                  <span>↗</span>
                </button>
                <button
                  className="text-button"
                  onClick={() =>
                    document
                      .getElementById("about")
                      ?.scrollIntoView({ behavior: "auto", block: "start" })
                  }
                >
                  {content.pageText.actions.meetMe} <span>↓</span>
                </button>
              </div>
              <div className="hero-meta">
                <span>
                  <i />
                  {content.profile.location}
                </span>
                <span>{content.pageText.hero.meta}</span>
              </div>
            </div>

            <div
              className="hero-visual"
              style={
                {
                  "--hero-position": content.profile.heroImagePosition,
                  "--hero-position-mobile": content.profile.heroImageMobilePosition,
                } as CSSProperties
              }
            >
              <div className="hero-image-wrap">
                <picture>
                  {heroCandidates.map(source => <source key={source.media + (source.type ?? "")} {...source} />)}
                  <img src={content.profile.heroImage} alt={`${content.profile.name} 的首页照片`} loading="eager" decoding="async" fetchPriority="high" draggable={false} />
                </picture>
                <span className="image-index">01</span>
                <div className="hero-image-label">
                  <span>{content.pageText.hero.imageLabel}</span>
                  <strong>{content.profile.name}</strong>
                </div>
              </div>
              <div className="hero-photo-copy">
                <p className="hero-photo-eyebrow">{content.profile.eyebrow}</p>
                <div className="hero-photo-title" role="heading" aria-level={1}>
                  {content.profile.title}
                </div>
                <p className="hero-photo-intro">{content.profile.intro}</p>
                <div className="hero-photo-actions">
                  <button
                    className="button button-light"
                    onClick={() =>
                      document
                        .getElementById("photography")
                        ?.scrollIntoView({ behavior: "auto", block: "start" })
                    }
                  >
                    {content.pageText.actions.viewPhotos}
                    <span>↗</span>
                  </button>
                  <button
                    className="text-button text-button-light"
                    onClick={() =>
                      document
                        .getElementById("about")
                        ?.scrollIntoView({ behavior: "auto", block: "start" })
                    }
                  >
                    {content.pageText.actions.meetMe} <span>↓</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
          <div className="scroll-cue">
            <span>{content.pageText.hero.scroll}</span>
            <i />
          </div>
        </section>

        <section id="about" className="page-section about-section">
          <div className="section-shell">
            <SectionHeading
              kicker={content.about.kicker}
              title={content.about.heading}
              note={content.pageText.about.note}
            />

            <div className="about-grid">
              <aside className="current-card">
                <span>{content.about.current.label}</span>
                <h3>{content.about.current.title}</h3>
                <p>{content.about.current.text}</p>
                <div className="current-card-line" />
                <button className="wander" onClick={surprise}>随便逛逛 <span aria-hidden="true">↗</span></button>
              </aside>
              <div className={"about-story"+(readMore?" is-long":"")}>
                <p className="about-lead">{content.about.lead}</p>
                {content.about.paragraphs.map((paragraph, index) => (
                  <p key={`${paragraph.slice(0, 12)}-${index}`}>{paragraph}</p>
                ))}
                {content.about.paragraphs.length>1 && <button className="about-more" aria-expanded={readMore} onClick={()=>setReadMore(!readMore)}>{readMore?"收起 ↑":"再读一点 ↓"}</button>}
              </div>
            </div>

            <div className="trait-grid">
              {content.about.traits.map((trait, index) => (
                <article className="trait-card" key={trait.title}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <h3>{trait.title}</h3>
                  <p>{trait.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="photography" className="page-section photography-section">
          <div className="section-shell">
            <div className="split-heading">
              <SectionHeading
                kicker={content.pageText.photography.kicker}
                title={content.pageText.photography.title}
                note={content.pageText.photography.note}
              />
              <div className="photo-count" aria-live="polite">
                <strong>{String(visiblePhotos.length).padStart(2, "0")}</strong>
                <span>{category===content.pageText.photography.all?"张作品":"/ "+visiblePhotographyCount+" 张"}</span>
              </div>
            </div>

            <div className="filter-row" aria-label="照片分类">
              {categories.map((item) => (
                <button
                  key={item}
                  className={category === item ? "active" : ""}
                  aria-pressed={category === item}
                  onClick={() => setCategory(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            {!visiblePhotos.length ? (
              <div className="photo-empty">
                <strong>{content.pageText.photography.emptyTitle}</strong>
                <span>{content.pageText.photography.emptyNote}</span>
              </div>
            ) : mobileGallery ? (
              <MobileGallery
                key={category}
                photos={visiblePhotos}
                imageMeta={content.imageMeta}
                selected={lightboxIndex}
                onOpen={openGalleryPhoto}
              />
            ) : (
              <PhotoGallery
                items={visiblePhotos}
                maxVisibleRows={4}
                imageMeta={content.imageMeta}
                onOpen={openGalleryPhoto}
                actionLabel={content.pageText.actions.photoAction}
              />
            )}
          </div>
        </section>

        <section id="hobbies" className="page-section hobbies-section">
          <div className="section-shell">
            <SectionHeading
              kicker={content.pageText.hobbies.kicker}
              title={content.pageText.hobbies.title}
              note={content.pageText.hobbies.note}
            />
            <CardRail kind="hobby" count={content.hobbies.length}>
              {content.hobbies.map((hobby, index) => (
                <button className="hobby-card" key={hobby.id} onClick={() => openHobby(hobby)}>
                  <img src={hobby.image} alt={hobby.title} loading="lazy" decoding="async" draggable={false}
                    width={content.imageMeta?.[hobby.image]?.width} height={content.imageMeta?.[hobby.image]?.height} />
                  <span className="hobby-number">{String(index + 1).padStart(2, "0")}</span>
                  <span className="hobby-copy">
                    <strong>{hobby.title}</strong>
                    <small>{hobby.summary}</small>
                    <em>{content.pageText.actions.hobbyAction}</em>
                  </span>
                </button>
              ))}
            </CardRail>
          </div>
        </section>

        <section id="travel" className="page-section travel-section">
          <div className="section-shell">
            <SectionHeading
              kicker={content.pageText.travel.kicker}
              title={!mobileGallery && content.pageText.travel.title === "走过的城市"
                ? "走过的城市，慢慢变成自己的地图"
                : content.pageText.travel.title}
              note={content.pageText.travel.note}
            />
            <TravelRoute
              cities={content.cities}
              onOpen={openCity}
              current={activeCity}
              visited={visited}
              routeStyle={content.travelRouteStyle}
            />
            <CardRail kind="city" count={content.cities.length} active={activeCity} onActive={setActiveCity}>
              {content.cities.map((city: CityItem, index) => (
                <button className="city-card" key={city.id} onFocus={()=>{if(!mobileGallery)setActiveCity(index);}} onMouseEnter={()=>{if(matchMedia("(hover:hover) and (min-width:901px)").matches)setActiveCity(index);}} onClick={() => openCity(city)}>
                  <img src={city.image} alt={city.name} loading="lazy" decoding="async" draggable={false}
                    width={content.imageMeta?.[city.image]?.width} height={content.imageMeta?.[city.image]?.height} />
                  <span className="city-index">{String(index + 1).padStart(2, "0")}</span>
                  <span className="city-copy">
                    <small>{city.date}</small>
                    <span className="city-card-title-row">
                      <strong>{city.name}</strong>
                      <CityRatingBadge rating={city.rating} />
                    </span>
                    <p>{city.note}</p>
                    <em>{city.photos.length ? city.photos.length+" 张照片 · " : ""}{content.pageText.actions.cityAction}</em>
                  </span>
                </button>
              ))}
            </CardRail>
          </div>
        </section>

        <section className="page-section work-section">
          <div className="section-shell work-grid">
            <div>
              <p className="eyebrow">{content.work.kicker}</p>
              <h2>{content.work.heading}</h2>
            </div>
            <div className="work-copy">
              <p>{content.work.text}</p>
              <small>{content.work.note}</small>
            </div>
          </div>
        </section>

        <section id="contact" className="page-section contact-section">
          <div className="section-shell contact-grid">
            <div>
              <p className="eyebrow">{content.contact.kicker}</p>
              <h2>{content.contact.heading}</h2>
              <p>{content.contact.text}</p>
            </div>
            <div className="contact-links">
              {content.contact.links.filter(link=>link.href && link.href!=="#" && !link.href.includes("example.com")).map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target={link.href.startsWith("http") ? "_blank" : undefined}
                  rel={link.href.startsWith("http") ? "noreferrer" : undefined}
                >
                  <span>{link.label}</span>
                  <strong>{link.value}</strong>
                  <em>↗</em>
                </a>
              ))}
            </div>
          </div>
          <CommunityStats visible={content.showStats !== false} />

          <div className="site-footer section-shell">
            <span suppressHydrationWarning>© {new Date().getFullYear()} {content.profile.name}</span>
            <span>{content.pageText.footer.tagline}</span>
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: "auto" })}
              aria-label="回到顶部"
            >
              {content.pageText.actions.backToTop}
            </button>
          </div>
        </section>
      </main>
      </div>

      <Lightbox
        items={visiblePhotos}
        index={lightboxIndex}
        onClose={closeTopOverlay}
        onChange={index=>pushOverlay({lightboxIndex:index},true)}
        related={related ? {name:related.name,open:()=>openCity(related)} : undefined}
        photoLabel={content.pageText.photography.lightboxLabel}
      />
      <Lightbox
        items={hobbyLightbox?.items ?? []}
        index={hobbyLightbox?.index ?? null}
        onClose={closeTopOverlay}
        onChange={index=>{if(hobbyLightbox)pushOverlay({hobbyLightbox:{...hobbyLightbox,index}},true);}}
        showDetails={false}
      />
      <DetailDrawer
        open={drawer !== null}
        kicker={drawer?.kicker ?? ""}
        title={drawer?.title ?? ""}
        description={drawer?.description ?? ""}
        body={drawer?.body}
        showInlinePhoto={mobileGallery}
        cityId={drawer?.cityId}
        cityRating={content.cities.find((city) => city.id === drawer?.cityId)?.rating}
        image={drawer?.image ?? ""}
        photos={drawer?.photos}
        adaptivePhotos={drawer?.adaptivePhotos}
        heroVariant={drawer?.heroVariant}
        passwordLock={drawer?.passwordLock}
        imageMeta={content.imageMeta}
        privateId={drawer?.privateId}
        hobbyId={drawer?.hobbyId}
        underneath={Boolean(hobbyLightbox)}
        next={nextCity ? {name:nextCity.name,open:()=>openCity(nextCity,true)} : undefined}
        onPhotoClick={(index,photos) => {
          pushOverlay({
            hobbyLightbox: {
              items: photos.map((photo, photoIndex) => ({
                id: `hobby-lightbox-${photoIndex}-${photo}`,
                title: `照片 ${photoIndex + 1}`,
                image: photo,
                caption: "",
              })),
              index,
            },
          });
        }}
        onClose={closeTopOverlay}
      />
      <div inert={overlayOpen}>{devEditor}</div>
    </div>
  );
}

export default App;



