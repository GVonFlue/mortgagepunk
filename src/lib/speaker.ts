/**
 * The speaker kit's words and reel, in one place, so /speaking and the
 * printable one-sheet at /speaking/one-sheet can never say two different
 * things about Chris.
 *
 * DRAFT COPY. Every line below waits on Chris's OK (and Neighborhood Loans
 * compliance, if they want to see it) before this page is linked from the
 * site. The talks themselves are not here: they come from Backstage →
 * Speaking, the same list /about shows.
 */
import { youtubeId } from "./content";

export const SPEAKER_LINE = "The American Dream didn’t fail. The explanation did.";

/** Short bio, under 500 characters: event programs, NAR-style forms, intros. */
export const SHORT_BIO =
  "Chris Waipa is a loan officer with more than 20 years in mortgage lending, " +
  "the founder of Mortgage Punk, and the creator of the American Dream Conference " +
  "in Wichita, Kansas. He hosts the Mortgage Punk Show and speaks on money, " +
  "homeownership and building a brand people want to belong to, in plain " +
  "language with no jargon.";

/** What an emcee reads out. Short on purpose: it is read aloud. */
export const INTRO =
  "Our next speaker has spent more than twenty years in mortgage lending and " +
  "got tired of watching people get talked down to about their own money. So he " +
  "built Mortgage Punk, a lending team, a show and a conference that explain the " +
  "game in plain words. Please welcome Chris Waipa.";

/** Formats a host can book. */
export const FORMATS = [
  { name: "Keynote", detail: "30 to 60 minutes, main stage" },
  { name: "Workshop", detail: "60 to 90 minutes, hands-on, with handouts" },
  { name: "Panel", detail: "Panelist or moderator" },
  { name: "Podcast or show guest", detail: "In person or remote" },
];

/** Rooms the talks are built for. */
export const AUDIENCES = [
  "REALTOR boards, brokerages and real estate conferences",
  "Real estate investor clubs and meetups",
  "First-time buyer and community money classes",
  "Business, chamber and entrepreneur events",
];

/** Stages he has actually been on. Add only what is confirmed. */
export const STAGES = [
  "The American Dream Conference, Wichita (creator and host)",
  "The Mortgage Punk Show (host)",
];

/**
 * The speaker reel. Set SPEAKER_REEL_URL in Vercel to a YouTube link (watch,
 * youtu.be or shorts form). Unset, or anything that is not YouTube, and the
 * reel section is simply not drawn, so the page never shows a broken player.
 */
export function reelEmbedUrl(raw = process.env.SPEAKER_REEL_URL): string | null {
  const id = raw ? youtubeId(raw.trim()) : null;
  return id ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : null;
}
