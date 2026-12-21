/**
 * Turns a link that points at this site into a plain path, and leaves every
 * other link alone.
 *
 * WHY. Links typed into Backstage (the announcement bar, first of all) are
 * copied from a browser address bar. On 21 December 2026 the live bar pointed
 * at mortgagepunk.vercel.app, because that was the address open at the time.
 * A vercel.app address is a deployment address: it can sit behind a Vercel
 * login, it splits search ranking away from mortgagepunk.com, and it opened in
 * a new tab as if it were someone else's site. A path ("/movement") always
 * means "this site, whichever domain the visitor is on".
 *
 * Own-site hosts: mortgagepunk.com, www.mortgagepunk.com, and any vercel.app
 * address whose name starts with "mortgagepunk" (the production alias and the
 * per-deployment previews). mortgagepunklive.com is NOT this site and stays a
 * full link.
 */
export function isOwnHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, "");
  return (
    h === "mortgagepunk.com" ||
    h === "www.mortgagepunk.com" ||
    (h.endsWith(".vercel.app") && h.startsWith("mortgagepunk"))
  );
}

/** "https://mortgagepunk.vercel.app/movement?x=1" -> "/movement?x=1". */
export function normalizeSiteHref(href: string): string {
  const raw = (href ?? "").trim();
  if (!raw) return "";
  // Bare domain typed without a scheme: "mortgagepunk.com/movement".
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("/")
    ? raw
    : /^[\w.-]+\.[a-z]{2,}(\/|$|\?|#)/i.test(raw) ? `https://${raw}` : raw;
  let u: URL;
  try {
    u = new URL(withScheme);
  } catch {
    return raw;
  }
  if ((u.protocol === "https:" || u.protocol === "http:") && isOwnHost(u.hostname)) {
    return `${u.pathname || "/"}${u.search}${u.hash}`;
  }
  return withScheme;
}

/** True when the link stays on this site (a path), so it opens in the same tab. */
export function isInternalHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//");
}
