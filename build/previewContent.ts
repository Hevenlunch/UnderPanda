import sharp from "sharp";
import { createCipheriv, createHash, pbkdf2Sync, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { normalizePath, type Plugin } from "vite";
import type { SiteContent } from "../src/types";

// Only files explicitly referenced by published entries are part of the preview.
const sitePath = normalizePath(resolve("src/content/site.json"));
export function previewContent(staging: boolean) {
  let safe: SiteContent;
  function source(): Plugin {
    return {
      name: "preview-public-data",
      enforce: "pre",
      load(id) {
        if (normalizePath(id) === sitePath) return JSON.stringify(safe);
      },
    };
  }
  const pack: Plugin = {
    name: "preview-asset-pack",
    apply: "build",
    async buildStart() {
      safe = JSON.parse(await readFile(sitePath, "utf8"));
      const emit = (fileName: string, bytes: Buffer | string) =>
        this.emitFile({ type: "asset", fileName, source: bytes });
      const readImage = (url: string) => {
        if (!/^\/images\/[\w./-]+$/.test(url) || url.includes("..")) throw Error("Invalid image path");
        return readFile("public" + url);
      };
      const files = new Map<string, string>();
      const metadata = safe.imageMeta || {};
      safe.imageMeta = {};
      async function include(url: string) {
        if (!url || !url.startsWith("/images/")) return url;
        const bytes = await readImage(url);
        const hash = createHash("sha256").update(bytes).digest("hex");
        const existing = files.get(hash);
        if (existing) return existing;
        files.set(hash, url);
        emit(url.slice(1), bytes);
        if (metadata[url]) safe.imageMeta![url] = metadata[url];
        return url;
      }
      for (const key of ["avatar","heroImage","heroImageSmall"] as const) {
        safe.profile[key] = await include(safe.profile[key]);
      }
      safe.photography = safe.photography.filter(photo => photo.visible !== false);
      // Mobile mosaics use a smaller rendition. The lightbox and desktop keep the original file.
      for (const photo of safe.photography) {
        photo.image = await include(photo.image);
        const meta = safe.imageMeta[photo.image];
        if (!meta || meta.thumbnail || !photo.image.startsWith("/images/") || !/\.(webp|jpe?g|png)$/i.test(photo.image)) continue;
        const source = await readImage(photo.image);
        if (source.length < 96 * 1024) continue;
        const thumbnail = await sharp(source).rotate().resize({width:840, withoutEnlargement:true})
          .webp({quality:86, effort:4}).toBuffer();
        if (thumbnail.length >= source.length) continue;
        const hash = createHash("sha256").update(thumbnail).digest("hex").slice(0,16);
        meta.thumbnail = "/assets/mosaic/" + hash + ".webp";
        emit(meta.thumbnail.slice(1), thumbnail);
      }
      for (const city of safe.cities) {
        city.image = await include(city.image);
        for (const [i,url] of city.photos.entries()) city.photos[i] = await include(url);
      }
      for (const hobby of safe.hobbies) {
        hobby.image = await include(hobby.image);
        const password = hobby.password;
        delete hobby.password;
        if (!hobby.passwordLockEnabled) {
          for (const [i,url] of (hobby.photos ?? []).entries()) hobby.photos![i] = await include(url);
          continue;
        }
        if (!password) throw Error("A private entry has no password");
        const id = createHash("sha256").update(hobby.id).digest("hex").slice(0,16);
        const salt = randomBytes(16);
        const key = pbkdf2Sync(password, salt, 100000, 32, "sha256");
        function seal(name: string, bytes: Buffer) {
          const iv = randomBytes(12);
          const cipher = createCipheriv("aes-256-gcm",key,iv);
          const data = Buffer.concat([cipher.update(bytes),cipher.final(),cipher.getAuthTag()]);
          emit("_vault/" + id + "/" + name,Buffer.concat([salt,iv,data]));
        }
        const photos: string[] = [];
        for (const [i,url] of (hobby.photos ?? []).entries()) {
          const name = i + "." + url.split(".").pop()!.toLowerCase();
          seal(name, await readImage(url));
          photos.push("/_album/" + id + "/" + name);
        }
        seal("entry", Buffer.from(JSON.stringify({
          detail:hobby.detail, paragraphs:hobby.paragraphs, photos
        })));
        hobby.privateId = id;
        hobby.detail = "";
        delete hobby.paragraphs;
        delete hobby.photos;
      }
      const base = await readFile("public/_headers", "utf8");
      if (!staging) emit("admin/index.html", await readFile("public/admin/index.html"));
      emit("_headers", (staging ? base.replace("/*", "/*\n  X-Robots-Tag: noindex, nofollow") : base) +
        "\n/_vault/*\n  Cache-Control: no-store\n");
    },
  };
  return {pack,source};
}
