import Image from "next/image";
import Link from "next/link";
import k from "@/components/sections/Speaking.module.css";
import { getTalks, getImages } from "@/lib/db";
import { pickImage } from "@/lib/images";
import { pageMeta } from "@/lib/meta";
import { SITE_URL } from "@/lib/siteUrl";
import { AUDIENCES, FORMATS, SHORT_BIO, SPEAKER_LINE } from "@/lib/speaker";
import PrintButton from "./PrintButton";

export const metadata = pageMeta({
  title: "Chris Waipa — Speaker One-Sheet",
  description: "One page on Chris Waipa for event planners: talks, formats, bio and how to book.",
  path: "/speaking/one-sheet",
  index: false,
});

export const revalidate = 300;

/**
 * /speaking/one-sheet — the speaker one-sheet as a web page that prints to
 * exactly one US Letter page. "Save as PDF" in the print dialog is the PDF
 * that gets emailed to planners, so the PDF can never drift from the site:
 * same words (lib/speaker.ts), same talks (Backstage → Speaking).
 *
 * Not in the sitemap and marked noindex: it is a handout, not a page.
 */
export default async function OneSheet() {
  const [talks, images] = await Promise.all([getTalks(), getImages()]);
  const photo = pickImage(images, "about-booking");
  const host = SITE_URL.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const [line1, line2] = SPEAKER_LINE.split(". ");

  return (
    <>
      {/* Print only the sheet: the chat button and music player sit outside it. */}
      <style>{`@media print{html,body{background:#fff !important}body *{visibility:hidden}#one-sheet,#one-sheet *{visibility:visible}#one-sheet{position:absolute;left:0;top:0;width:100%}}`}</style>
      <div className={k.printBar}>
        <Link href="/speaking">Back to the speaker page</Link>
        <PrintButton />
      </div>
      <main id="one-sheet" className={k.sheet}>
        <header className={k.sheetHead}>
          <div>
            <h1 className={k.sheetName}>Chris Waipa</h1>
            <p className={k.sheetRole}>Speaker &middot; Founder, Mortgage Punk &middot; Creator, The American Dream Conference</p>
            <p className={k.sheetLine}>
              {line1}. <em>{line2}</em>
            </p>
            <p className={k.sheetBio}>{SHORT_BIO}</p>
          </div>
          <Image
            src={photo.src}
            alt="Chris Waipa speaking at the American Dream Conference"
            width={photo.width}
            height={photo.height}
            sizes="260px"
            priority
          />
        </header>

        <div className={k.sheetCols}>
          <section>
            <h2 className={k.sheetH}>Talks</h2>
            {talks.map((t) => (
              <p key={t.id} className={k.sheetTalk}>
                <strong>{t.title}</strong>
                <span>{t.blurb}</span>
              </p>
            ))}
          </section>
          <section>
            <h2 className={k.sheetH}>Formats</h2>
            <ul className={k.sheetList}>
              {FORMATS.map((f) => (
                <li key={f.name}>
                  <strong>{f.name}:</strong> {f.detail}
                </li>
              ))}
            </ul>
            <h2 className={k.sheetH}>Built for</h2>
            <ul className={k.sheetList}>
              {AUDIENCES.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </section>
        </div>

        <footer className={k.sheetFoot}>
          <span>
            <strong>Book Chris:</strong> {host}/book &middot; Reel and full kit: {host}/speaking
          </span>
          <span>Chris Waipa &middot; NMLS #339232. Lending is conducted through Neighborhood Loans.</span>
        </footer>
      </main>
    </>
  );
}
