import Link from "next/link";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import SiteNav from "@/components/layout/SiteNav";
import SiteFooter from "@/components/layout/SiteFooter";
import PageHead from "@/components/layout/PageHead";
import s from "@/components/Site.module.css";
import { getOpenEvents } from "@/lib/db";
import { eventDay, seatsLeft } from "@/lib/rsvp";
import { pageMeta } from "@/lib/meta";

/* Seats change as people sign up, so this is read on every request. The
   list is one small database call. */
export const dynamic = "force-dynamic";

export const metadata = pageMeta({
  title: "Events",
  description: "Mortgage Punk live: Backstage Pass nights and the American Dream Conference. Save your seat.",
  path: "/events",
});

/**
 * /events — every event taking RSVPs.
 *
 * The list comes from the Suite (Events, "Take RSVPs on the website"). An
 * event shows here the moment that box is ticked and leaves the day after it
 * happens, with no deploy. Nothing is listed here by hand.
 *
 * WHEN THERE ARE NONE the page says so and points at the conference, instead
 * of showing an old date. A stale event on a live site is how people drive to
 * an empty room.
 */
export default async function Events() {
  const events = (await getOpenEvents()).filter((e) => e.slug);

  return (
    <>
      <AnnouncementBar />
      <SiteNav />
      <PageHead
        kicker="Mortgage Punk Live"
        title="Get in"
        accent="the room."
        lede="Backstage Pass nights and the American Dream Conference. Pick a date and save your seat."
      />

      <section className={`${s.sec} ${s.dark}`} style={{ paddingTop: 0 }}>
        <div className={s.wrap}>
          {events.length === 0 ? (
            <div className={s.evt} style={{ maxWidth: 720 }}>
              <span className={s.tag}>Coming up</span>
              <h3>The next date is being set.</h3>
              <div className={s.meta}>Nothing is open for sign-up right now. The conference page has what is coming.</div>
              <Link href="/movement" className={`${s.btn} ${s.btnGhost}`}>
                The American Dream Conference <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", gap: 22 }}>
              {events.map((e) => {
                const left = seatsLeft(e);
                return (
                  <article key={e.id} className={s.evt}>
                    <span className={s.tag}>
                      {left === null ? "Open" : left === 0 ? "Waitlist" : `${left} ${left === 1 ? "seat" : "seats"} left`}
                    </span>
                    <h3>{e.name}</h3>
                    <div className={s.meta}>
                      <strong>{eventDay(e.starts_on)}</strong>
                      {e.start_time ? ` at ${e.start_time}` : ""}
                      <br />
                      {[e.venue, e.city].filter(Boolean).join(", ")}
                    </div>
                    <Link href={`/events/${e.slug}`} className={`${s.btn} ${s.btnSolid}`}>
                      {left === 0 ? "Join the waitlist" : "Save my seat"} <span aria-hidden="true">&rarr;</span>
                    </Link>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
