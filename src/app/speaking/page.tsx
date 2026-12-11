import Image from "next/image";
import Link from "next/link";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import SiteNav from "@/components/layout/SiteNav";
import SiteFooter from "@/components/layout/SiteFooter";
import a from "@/components/sections/About.module.css";
import k from "@/components/sections/Speaking.module.css";
import { getTalks, getImages } from "@/lib/db";
import { pickImage } from "@/lib/images";
import { pageMeta } from "@/lib/meta";
import { AUDIENCES, FORMATS, INTRO, SHORT_BIO, SPEAKER_LINE, STAGES, reelEmbedUrl } from "@/lib/speaker";

export const metadata = pageMeta({
  title: "Book Chris Waipa to Speak",
  description:
    "Speaker kit for Chris Waipa: talks, formats, bio, intro and reel. Money, homeownership and building a brand people want to belong to, in plain words.",
  path: "/speaking",
});

export const revalidate = 300;

/**
 * /speaking — the speaker kit page an event planner is sent to.
 *
 * /about tells Chris's story and lists the talks for a fan. This page is for
 * the person deciding whether to put him on their stage: the reel first, then
 * the talks, the formats, a bio and intro they can copy, and one button to
 * /book. Everything a planner would otherwise email to ask for.
 *
 * The talks come from Backstage → Speaking (the same list as /about). The
 * words live in lib/speaker.ts, shared with the printable one-sheet. The reel
 * appears only once SPEAKER_REEL_URL is set.
 */
export default async function Speaking() {
  const [talks, images] = await Promise.all([getTalks(), getImages()]);
  const stagePhoto = pickImage(images, "about-booking");
  const reel = reelEmbedUrl();

  return (
    <>
      <AnnouncementBar />
      <SiteNav />

      {/* 1 — the line and the ask */}
      <section className={`${a.story} ${a.wash} ${a.washStage}`}>
        <div className={a.storyGrid}>
          <div>
            <div className={a.kick}>Speaker kit</div>
            <h1 className={a.h2} style={{ color: "var(--mp-bone)" }}>
              Chris Waipa
              <br />
              <em>on your stage.</em>
            </h1>
            <p className={a.pull} style={{ marginTop: 28 }}>
              {SPEAKER_LINE}
            </p>
            <div className={a.bookBtns} style={{ marginTop: 28 }}>
              <Link href="/book?type=speaking" className={`${a.btn} ${k.btnLight}`}>
                Check a date &rarr;
              </Link>
              <Link href="/speaking/one-sheet" className={`${a.btn} ${k.btnGhost}`}>
                One-sheet &rarr;
              </Link>
            </div>
          </div>
          <div className={k.photo}>
            <Image
              src={stagePhoto.src}
              alt="Chris Waipa speaking at the American Dream Conference"
              width={stagePhoto.width}
              height={stagePhoto.height}
              priority
              sizes="(max-width: 900px) 92vw, 44vw"
            />
          </div>
        </div>
      </section>

      {/* 2 — the reel, only once there is one */}
      {reel && (
        <section className={k.reel}>
          <div className={k.reelInner}>
            <div className={a.kick}>Reel</div>
            <div className={k.frame}>
              <iframe
                src={reel}
                title="Chris Waipa speaker reel"
                loading="lazy"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
          </div>
        </section>
      )}

      {/* 3 — talks, from Backstage → Speaking */}
      <section className={a.dates} id="talks">
        <div className={a.datesHead}>
          <div className={a.kick}>Talks</div>
          <h2 className={a.h2}>
            Pick the one
            <br />
            <em>your room needs.</em>
          </h2>
          <p className={a.lede}>
            Every talk teaches. No pitch, no rate talk, no motivational fog.
            Each one can run as a keynote or a hands-on workshop.
          </p>
        </div>
        <div className={a.dateList}>
          {talks.map((t, i) => (
            <Link key={t.id} href={`/book?talk=${t.id}`} className={a.dateRow}>
              <span className={a.dateNo}>{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3 className={a.dateTitle}>{t.title}</h3>
                <p className={a.dateBlurb}>{t.blurb}</p>
              </div>
              <span className={a.dateGo}>
                Ask about it <i>&rarr;</i>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 4 — formats, rooms, stages */}
      <section className={k.facts}>
        <div className={k.factsGrid}>
          <div>
            <div className={a.kick}>Formats</div>
            <ul className={k.list}>
              {FORMATS.map((f) => (
                <li key={f.name}>
                  <strong>{f.name}</strong>
                  <span>{f.detail}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className={a.kick}>Built for</div>
            <ul className={k.list}>
              {AUDIENCES.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
          <div>
            <div className={a.kick}>Stages</div>
            <ul className={k.list}>
              {STAGES.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 5 — copy-ready bio and intro */}
      <section className={k.copy}>
        <div className={k.copyGrid}>
          <div>
            <div className={a.kick}>Bio</div>
            <p className={k.copyText}>{SHORT_BIO}</p>
          </div>
          <div>
            <div className={a.kick}>Intro, read aloud</div>
            <p className={k.copyText}>{INTRO}</p>
          </div>
        </div>
      </section>

      {/* 6 — booking */}
      <section className={a.book}>
        <div className={a.bookInner}>
          <div className={a.kick} style={{ color: "var(--mp-black)" }}>
            Booking
          </div>
          <h2 className={a.h2}>
            Get Chris
            <br />
            <em>in the room.</em>
          </h2>
          <p className={a.lede}>
            Tell us the room, the date and the crowd. Someone comes back to you.
          </p>
          <div className={a.bookBtns}>
            <Link href="/book?type=speaking" className={`${a.btn} ${a.btnDark}`}>
              Book Chris to speak &rarr;
            </Link>
            <Link href="/book?type=podcast" className={`${a.btn} ${a.btnOutline}`}>
              Have him on your show &rarr;
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </>
  );
}
