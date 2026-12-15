// The preview only contains ciphertext for locked albums. Its key is never bundled.
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const denied = () => new Response(null,{status:403,headers});
const types = {webp:"image/webp", jpg:"image/jpeg", jpeg:"image/jpeg", png:"image/png", avif:"image/avif", gif:"image/gif"};
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/_vault/")) return denied();
    if (!url.pathname.startsWith("/_album/")) return env.ASSETS.fetch(request);
    const match = /^\/_album\/([a-f0-9]{16})\/(entry|\d+\.(?:webp|jpe?g|png|gif|avif))$/.exec(url.pathname);
    if (!match) return denied();
    const [,id,file] = match;
    const entry = file === "entry";
    const name = "__Secure-up-" + id;
    const cookie = request.headers.get("cookie")?.split(/;\s*/).find(item=>item.startsWith(name+"="))?.slice(name.length+1);
    if (entry) {
      if (request.method!=="POST" || request.headers.get("origin") !== url.origin ||
        request.headers.get("content-type") !== "application/json" || Number(request.headers.get("content-length")) > 2048) return denied();
    } else if (request.method!=="GET" || !cookie || !/^[A-Za-z0-9+/]{43}=$/.test(cookie)) return denied();
    const res = await env.ASSETS.fetch(new URL("/_vault/"+id+"/"+file,url));
    if (!res.ok) return denied();
    const encoded = new Uint8Array(await res.arrayBuffer());
    try {
      let raw;
      if (entry) {
        const {password} = await request.json();
        if (typeof password!=="string" || !password || password.length>256) return denied();
        const secret = await crypto.subtle.importKey("raw",new TextEncoder().encode(password),"PBKDF2",false,["deriveBits"]);
        raw = new Uint8Array(await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",iterations:100000,salt:encoded.slice(0,16)},secret,256));
      } else {
        raw = Uint8Array.from(atob(cookie),ch=>ch.charCodeAt(0));
      }
      const key = await crypto.subtle.importKey("raw",raw,"AES-GCM",false,["decrypt"]);
      const plain = await crypto.subtle.decrypt({name:"AES-GCM",iv:encoded.slice(16,28)},key,encoded.slice(28));
      if (!entry) return new Response(plain,{headers:{...headers,"Content-Type":types[file.split(".").pop()]}});
      return new Response(plain,{headers:{...headers,"Content-Type":"application/json; charset=utf-8",
        "Set-Cookie":name+"="+btoa(String.fromCharCode(...raw))+"; Max-Age=900; HttpOnly; Secure; SameSite=Strict; Path=/_album/"+id+"/"}});
    } catch {return denied();}
  }
};
