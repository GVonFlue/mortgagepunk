import Link from "next/link";
import s from "../Site.module.css";
import b from "../blog/Blog.module.css";
import Markdown, { Inline } from "../blog/Markdown";
import CallBooking from "../ui/CallBooking";
import { postDate, type BlogPost } from "@/lib/blog";
import { SITE_URL } from "@/lib/siteUrl";

/**
 * One article: a dark masthead, then the text on the light reading panel,
 * the questions as tap-to-open answers, and one way to talk to a person.
 *
 * The closing box never promises a rate, an approval or a timeline; it offers
 * a conversation. The footer's NMLS and lender line sits under every post.
 */
export default function BlogArticle({ post, more }: { post: BlogPost; more: BlogPost[] }) {
  const url = `${SITE_URL}/blog/${post.slug}`;
  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: post.title,
      description: post.description,
      datePublished: post.date,
      dateModified: post.date,
      author: { "@type": "Person", name: post.author },
      publisher: { "@type": "Organization", name: "Mortgage Punk", url: SITE_URL },
      mainEntityOfPage: url,
      ...(post.keyword ? { keywords: post.keyword } : {}),
      ...(post.image ? { image: `${SITE_URL}${post.image.src}` } : {}),
    },
    ...(post.faq.length
      ? [{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: post.faq.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }]
      : []),
  ];

  return (
    <>
      <section className={`${s.sec} ${s.dark}`}>
        <div className={s.wrap}>
          <Link href="/blog" className={b.back}>&larr; All articles</Link>
          <div>{post.sample && <span className={b.sample}>Sample, preview only. Not on the live site.</span>}</div>
          <div className={s.kick}>{postDate(post.date)} &middot; {post.minutes} min read</div>
          <h1 className={b.title}>{post.title}</h1>
          {post.description && <p className={b.dek}>{post.description}</p>}
          <div className={b.byline}>
            <span>By <b>{post.author}</b></span>
          </div>
        </div>
      </section>

      <section className={`${s.sec} ${s.bone}`}>
        <article className={b.article}>
          {post.image && (
            // A plain img: the photo's size is not known ahead of time.
            // eslint-disable-next-line @next/next/no-img-element
            <img className={b.photo} src={post.image.src} alt={post.image.alt} />
          )}
          <Markdown md={post.bodyMd} />

          {post.faq.length > 0 && (
            <div className={b.faq}>
              <h2>Questions people ask</h2>
              {post.faq.map((f) => (
                <details key={f.q}>
                  <summary><Inline text={f.q} /></summary>
                  <p><Inline text={f.a} /></p>
                </details>
              ))}
            </div>
          )}

          <aside className={b.cta} aria-label="Talk to the team">
            <h2>Your situation <em>is not an article.</em></h2>
            <p>
              Every file is different. If this raised a question about yours, book a call with the team or start your application. No pressure, no runaround.
            </p>
            <div className={b.ctaRow}>
              {/* The same call booking as the rest of the site: asks name and
                  email, then opens Chris's calendar. (/book is for speaking
                  and press, not loans.) */}
              <CallBooking className={`${s.btn} ${s.btnSolid}`} label="Book a call" source="calendly-booking" />
              <Link href="/get-approved" className={`${s.btn} ${s.btnGhost}`}>Get approved &rarr;</Link>
            </div>
          </aside>
          <p className={b.note}>
            This article is general education, not a loan offer, rate quote or approval. Every loan depends on the borrower and is subject to underwriting.
          </p>

          {more.length > 0 && (
            <nav className={b.more} aria-label="More articles">
              <h2>Keep reading</h2>
              <ul className={b.moreList}>
                {more.map((m) => (
                  <li key={m.slug}>
                    <Link href={`/blog/${m.slug}`}>
                      {m.title}
                      <span>{m.minutes} min</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </article>
      </section>

      <script
        type="application/ld+json"
        // JSON.stringify output with "<" escaped cannot close the script tag.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }}
      />
    </>
  );
}
