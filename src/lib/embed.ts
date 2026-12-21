/**
 * Other sites allowed to show the Mortgage Punk assistant in a frame.
 *
 * mortgagepunklive.com is its own Webflow site (conference tickets), not this
 * app, so the assistant reaches it as a frame: public/embed/chat.js on that
 * site opens mortgagepunk.com/embed/chat?site=<key>.
 *
 * key: goes on the lead as source "chat-<key>", so the Suite can tell where
 * a chat lead came from. hosts: who may frame /embed (Content-Security-Policy
 * frame-ancestors, next.config.ts). Webflow's own preview address is allowed
 * so the paste-in can be checked there before the live site.
 */
export const EMBED_SITES: Record<string, { label: string; hosts: string[] }> = {
  mortgagepunklive: {
    label: "mortgagepunklive.com",
    hosts: ["https://mortgagepunklive.com", "https://www.mortgagepunklive.com", "https://*.webflow.io"],
  },
};

/** The known site key, or null. Anything else is treated as this site. */
export function embedSite(v: unknown): string | null {
  return typeof v === "string" && Object.hasOwn(EMBED_SITES, v) ? v : null;
}

/** frame-ancestors value for /embed pages. */
export function frameAncestors(): string {
  const hosts = Object.values(EMBED_SITES).flatMap((s) => s.hosts);
  return ["'self'", ...new Set(hosts)].join(" ");
}
