import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/**
 * The blog: articles Chris has approved, stored as files in this repo.
 *
 * WHY FILES, NOT THE DATABASE. A post reaches the site in exactly one way:
 * a pull request adds content/blog/<slug>.json, and a person merges it. The
 * Content Engine writes these files in the shape of its own BlogArticle
 * schema (media-engine packages/integrations/src/blog.ts, schema_version 1)
 * only after Chris has approved the article and it has passed compliance.
 * So there is no switch, no status column and no admin button that can put an
 * article on mortgagepunk.com by mistake. Merged means approved means live.
 *
 * Every file is checked here at build time. A file that doesn't fit is left
 * off the site and the build log says why, rather than rendering half a post.
 *
 * SAMPLES. content/blog-samples/ holds made-up posts so the design can be
 * seen on a Vercel preview. They are NEVER read in a production build.
 */

export type BlogFaq = { q: string; a: string };

export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  keyword: string | null;
  bodyMd: string;
  faq: BlogFaq[];
  author: string;
  /** ISO date-time Chris approved it. Shown as the post's date. */
  date: string;
  /** Optional photo, a path under /public (e.g. /blog/<slug>.jpg). */
  image: { src: string; alt: string } | null;
  minutes: number;
  sample: boolean;
};

const ROOT = process.cwd();
const DIRS: { dir: string; sample: boolean }[] = [
  { dir: path.join(ROOT, "content", "blog"), sample: false },
  ...(process.env.VERCEL_ENV === "production"
    ? []
    : [{ dir: path.join(ROOT, "content", "blog-samples"), sample: true }]),
];

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const str = (v: unknown, max: number, min = 1): v is string =>
  typeof v === "string" && v.trim().length >= min && v.length <= max;

/** Checks one file against BlogArticle v1. Returns the post or the reason. */
export function parseArticle(raw: unknown, file: string, sample: boolean): BlogPost | string {
  if (!raw || typeof raw !== "object") return "not a JSON object";
  const a = raw as Record<string, unknown>;
  if (a.schema_version !== 1) return "schema_version must be 1";
  if (!str(a.slug, 80) || !SLUG.test(a.slug)) return "slug must be lower-case words joined by dashes";
  if (`${a.slug}.json` !== path.basename(file)) return `file name must be ${String(a.slug)}.json`;
  if (!str(a.title, 200)) return "title missing or too long";
  if (!str(a.meta_description, 320, 0)) return "meta_description missing or too long";
  if (!str(a.body_md, 100_000)) return "body_md missing";
  if (!str(a.author, 120)) return "author missing";
  if (!str(a.approved_at, 40) || Number.isNaN(Date.parse(a.approved_at))) return "approved_at must be a date";
  // Approval is the whole point: no approver, no post.
  if (!str(a.approved_by, 80)) return "approved_by missing (articles go live only after approval)";
  if (a.target_keyword !== null && a.target_keyword !== undefined && !str(a.target_keyword, 200, 0)) return "target_keyword must be text";
  const faqRaw = a.faq ?? [];
  if (!Array.isArray(faqRaw)) return "faq must be a list";
  const faq: BlogFaq[] = [];
  for (const f of faqRaw) {
    const o = f as Record<string, unknown>;
    if (!o || !str(o.q, 400) || !str(o.a, 4000)) return "each faq needs q and a";
    faq.push({ q: o.q.trim(), a: o.a.trim() });
  }
  // The engine's image is a private storage key, so it is not used here. A
  // public photo is a file at /public/blog/<slug>.jpg named in image_src.
  let image: BlogPost["image"] = null;
  if (a.image_src !== undefined) {
    if (!str(a.image_src, 200) || !/^\/blog\/[a-z0-9-]+\.(jpg|jpeg|png|webp)$/.test(a.image_src)) return "image_src must be /blog/<name>.jpg|png|webp";
    image = { src: a.image_src, alt: str(a.image_alt, 300, 0) ? a.image_alt : "" };
  }
  const body = a.body_md.trim();
  const words = (body + " " + faq.map((f) => `${f.q} ${f.a}`).join(" ")).split(/\s+/).length;
  return {
    slug: a.slug,
    title: a.title.trim(),
    description: a.meta_description.trim(),
    keyword: typeof a.target_keyword === "string" && a.target_keyword.trim() ? a.target_keyword.trim() : null,
    bodyMd: body,
    faq,
    author: a.author.trim(),
    date: new Date(a.approved_at).toISOString(),
    image,
    minutes: Math.max(1, Math.round(words / 230)),
    sample,
  };
}

let cache: Promise<BlogPost[]> | null = null;

async function load(): Promise<BlogPost[]> {
  const posts: BlogPost[] = [];
  for (const { dir, sample } of DIRS) {
    let files: string[] = [];
    try {
      files = (await readdir(dir)).filter((f) => f.endsWith(".json"));
    } catch {
      continue;
    }
    for (const f of files) {
      const file = path.join(dir, f);
      let parsed: BlogPost | string;
      try {
        parsed = parseArticle(JSON.parse(await readFile(file, "utf8")), file, sample);
      } catch {
        parsed = "not valid JSON";
      }
      if (typeof parsed === "string") {
        console.warn(`[blog] left off the site: ${path.relative(ROOT, file)}: ${parsed}`);
        continue;
      }
      if (posts.some((p) => p.slug === parsed.slug)) continue; // a real post wins over a sample
      posts.push(parsed);
    }
  }
  return posts.sort((x, y) => y.date.localeCompare(x.date));
}

/** Every post, newest first. */
export function getPosts(): Promise<BlogPost[]> {
  return (cache ??= load());
}

export async function getPost(slug: string): Promise<BlogPost | null> {
  return (await getPosts()).find((p) => p.slug === slug) ?? null;
}

/** "December 21, 2026", in Central time, where Chris is. */
export function postDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long", day: "numeric", year: "numeric", timeZone: "America/Chicago",
  });
}
