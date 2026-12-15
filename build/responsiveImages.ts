import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { createServer, type IndexHtmlTransformContext, type Plugin } from "vite";
import type { HarborSources } from "../src/heroSources";
import type { SiteContent } from "../src/types";

const moduleId = "virtual:photo-sources";


function inlineHomeStyles(html: string, context: IndexHtmlTransformContext) {
  return html.replace(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g, (tag, href: string) => {
    const asset = context.bundle?.[href.replace(/^\//, "")];
    if (asset?.type !== "asset") return tag;
    const css = typeof asset.source === "string" ? asset.source : Buffer.from(asset.source).toString("utf8");
    return "<style>" + css + "</style>";
  });
}

export function responsiveImages(previewSource?: () => Plugin, mode = "production"): Plugin {
  let building = false;
  let site: SiteContent;
  let harbor: HarborSources | undefined;
  const virtualSource = () => "export const harbor = " + (JSON.stringify(harbor) ?? "undefined");
  return {
    name: "responsive-portfolio-images",
    configResolved(config) { building = config.command === "build"; },
    async buildStart() {
      site = JSON.parse(await readFile("src/content/site.json", "utf8"));
      if (!building || previewSource) return;
      const emitted = new Set<string>();
      const emitImage = (buffer: Buffer, extension: string) => {
        const digest = createHash("sha256").update(buffer).digest("hex").slice(0, 16);
        const fileName = "assets/photos/" + digest + "." + extension;
        if (!emitted.has(fileName)) {
          this.emitFile({ type: "asset", fileName, source: buffer });
          emitted.add(fileName);
        }
        return "/" + fileName;
      };
      if (site.profile.heroImage === "/images/hero-harbor.webp" || site.profile.heroImageSmall === "/images/hero-harbor-small.webp") {
        const master = await readFile("build/media/harbor-master.jpg");
        const makeSet = async (widths: number[], quality: number, portrait = false) => {
          const images: string[] = [];
          for (const width of widths) {
            const photo = sharp(master).resize({ width, height: portrait ? width * 3 / 4 : undefined, position: "centre" });
            const buffer = await photo.avif({ quality, effort: 6, chromaSubsampling: "4:2:0" }).toBuffer();
            images.push(emitImage(buffer, "avif") + " " + width + "w");
          }
          return images.join(", ");
        };
        harbor = {
          portrait: await makeSet([560, 896, 1360, 1920], 46, true),
          mobile: await makeSet([880, 1440, 2160], 60),
          desktop: await makeSet([1920, 2880, 3993], 70),
        };
      }
    },
    resolveId(id) { if (id === moduleId) return "\0" + id; },
    load(id) {
      if (id === "\0" + moduleId) return virtualSource();
    },
    transformIndexHtml: { order: "post", async handler(html, context) {
      if (!building) return html;
      if (mode === "production") html = html.replace('content="3.0.0-preview"', 'content="3.0.0"');
      // The parser discovers the actual picture and its first matching source directly in HTML.
      const renderer = await createServer({
        configFile: false, appType: "custom", mode,
        server: { middlewareMode: true, hmr: false, watch: null },
        optimizeDeps: { noDiscovery: true, include: [] },
        plugins: [previewSource?.(), {
          name: "prerender-photo-sources",
          resolveId(id) { if (id === moduleId) return "\0" + id; },
          load(id) { if (id === "\0" + moduleId) return virtualSource(); },
        }],
      });
      try {
        const { renderHome } = await renderer.ssrLoadModule("/build/renderHome.tsx");
        return inlineHomeStyles(html, context).replace('<div id="root"></div>', () => '<div id="root">' + renderHome() + '</div>');
      } finally {
        await renderer.close();
      }
    } },
  };
}
