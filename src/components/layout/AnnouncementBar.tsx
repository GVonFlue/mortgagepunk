import s from "../Site.module.css";
import { getAnnouncement } from "@/lib/db";
import { normalizeSiteHref, isInternalHref } from "@/lib/siteLink";

/**
 * Site-wide banner, controlled from /backstage → Announcement.
 * Renders nothing at all when switched off, so there is no empty strip and no
 * layout shift on pages where it isn't showing.
 */
export default async function AnnouncementBar() {
  const a = await getAnnouncement();
  if (!a.enabled || !a.text.trim()) return null;

  // Links to this site become paths and open in the same tab; anything else
  // (tickets, mortgagepunklive.com) opens in a new one. See lib/siteLink.ts.
  const href = normalizeSiteHref(a.href);
  const inner = (
    <>
      {a.text} <span aria-hidden="true">&rarr;</span>
    </>
  );

  return (
    <div className={s.annBar}>
      {href ? (
        isInternalHref(href) ? (
          <a href={href}>{inner}</a>
        ) : (
          <a href={href} target="_blank" rel="noopener noreferrer">{inner}</a>
        )
      ) : (
        <span>{inner}</span>
      )}
    </div>
  );
}
