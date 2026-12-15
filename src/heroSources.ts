import type { Profile } from "./types";

export interface HarborSources {
  desktop: string;
  mobile: string;
  portrait: string;
}

export interface HeroSource {
  media: string;
  sizes: string;
  srcSet: string;
  type?: string;
}

export function heroSources(
  profile: Pick<Profile, "heroImage" | "heroImageSmall" | "heroImageMobilePosition">,
  harbor?: HarborSources,
): HeroSource[] {
  const mobile = profile.heroImageSmall || profile.heroImage;
  const desktopSizes = "(max-width: 1262px) calc(100vw - 32px), 1230px";
  const mobileMedia = "(max-width: 900px)";
  const result: HeroSource[] = [];
  if (harbor && mobile === "/images/hero-harbor-small.webp") {
    // This crop only removes side pixels already outside the centered cover box.
    if (/^(center|50%)(\s|$)/.test(profile.heroImageMobilePosition || "center")) {
      result.push({ type: "image/avif", media: "(max-width: 640px) and (max-aspect-ratio: 1/2)",
        sizes: "max(100vw, min(52vh, 667px), 380px)", srcSet: harbor.portrait });
    }
    result.push({ type: "image/avif", media: mobileMedia, sizes: "max(100vw, min(80vh, 889px))", srcSet: harbor.mobile });
  }
  result.push({ media: mobileMedia, sizes: "100vw", srcSet: mobile });
  if (harbor && profile.heroImage === "/images/hero-harbor.webp") {
    result.push({ type: "image/avif", media: "(min-width: 900.01px)", sizes: desktopSizes, srcSet: harbor.desktop });
  }
  return result;
}
