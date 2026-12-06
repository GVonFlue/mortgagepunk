import Link from "next/link";
import { notFound } from "next/navigation";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import SiteNav from "@/components/layout/SiteNav";
import SiteFooter from "@/components/layout/SiteFooter";
import RsvpForm from "@/components/sections/RsvpForm";
import s from "@/components/Site.module.css";
import { getOpenEvents } from "@/lib/db";
import { eventDay, seatsLeft } from "@/lib/rsvp";
import { pageMeta } from "@/lib/meta";

/* Read on every request: the seat count on this page is a promise to the
   person about to fill in the form. */
export const dynamic = "force-dynamic";

/* The Suite's event kinds (mortgagepunk-suite, src/lib/mp.ts EVENT_KINDS). A
   kind added there that is missing here gets the neutral label, never the
   wrong one. */
const KIND_LABEL: Record<string, string> = {
  conference: "The Conference",
  backstage_pass: "Backstage Pass",
  realtor_room: "Realtor Room",
};

async function find(slug: string) {
  return (await getOpenEvents()).find((e) => e.slug === slug) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const e = await find(slug);
  return pageMeta({
    title: e ? e.name : "Events",
    description: e
      ? `${e.name}, ${eventDay(e.starts_on)}${e.city ? ` in ${e.city}` : ""}. Save your seat.`
      : "Mortgage Punk live events.",
    path: `/events/${slug}`,
  });
}

/**
 * /events/<slug> — one event and its sign-up form.
 *
 * This is the link that goes on the flyer, in the text and in the bio. The
 * slug is set in the Suite when RSVPs are turned on.
 *
 * AN EVENT THAT IS OVER, CLOSED OR MISTYPED IS A 404, with the not-found page
 * pointing back into the site. It is not a form that accepts a sign-up for a
 * night that already happened. The database refuses that too (see
 * site_event_rsvp); this is the same rule one layer up.
 */
export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const e = await find(slug);
  if (!e) notFound();

  const left = seatsLeft(e);
  const when = `${eventDay(e.starts_on)}${e.start_time ? ` at ${e.start_time}` : ""}`;
  const where = [e.venue, e.city].filter(Boolean).join(", ");

  return (
    <>
      <AnnouncementBar />
      <SiteNav />

      <section className={`${s.sec} ${s.dark} ${s.wash} ${s.washStage}`} aria-label={e.name}>
        <div className={s.wrap}>
          <div className={s.lead}>
            <div>
              <div className={s.kick}>{KIND_LABEL[e.kind] ?? "Mortgage Punk Live"}</div>
              <h1 className={s.h2}>{e.name}</h1>
              <p className={s.lede}>
                <strong>{when}</strong>
                {where && (
                  <>
                    <br />
                    {where}
                  </>
                )}
              </p>
              {e.blurb && (
                <p className={s.lede} style={{ marginTop: 18, whiteSpace: "pre-line" }}>
                  {e.blurb}
                </p>
              )}
              {left !== null && (
                <p className={s.lede} style={{ marginTop: 18, color: "var(--mp-red)" }}>
                  {left === 0 ? "Every seat is taken. The waitlist is open." : `${left} ${left === 1 ? "seat" : "seats"} left.`}
                </p>
              )}
              <p className={s.disc} style={{ marginTop: 28 }}>
                <Link href="/events" style={{ color: "var(--mp-red)" }}>
                  See every date &rarr;
                </Link>
              </p>
            </div>
            <RsvpForm slug={slug} eventName={e.name} when={when} where={where} full={left === 0} />
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
