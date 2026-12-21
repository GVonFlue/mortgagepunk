import Link from "next/link";
import s from "../Site.module.css";
import b from "../blog/Blog.module.css";
import { postDate, type BlogPost } from "@/lib/blog";

/**
 * The list of approved articles. The newest one runs full width.
 * With no articles yet, the page says so plainly and points to the library,
 * which already has the videos the articles are written from.
 */
export default function BlogIndex({ posts }: { posts: BlogPost[] }) {
  return (
    <section className={`${s.sec} ${s.dark}`}>
      <div className={s.wrap}>
        <div className={s.kick}>The Blog</div>
        <h1 className={s.h2}>
          Straight talk
          <br />
          <em>on money.</em>
        </h1>
        <p className={s.lede}>
          From the show, the stage and the office. How the mortgage game really works, in plain words.
        </p>

        {posts.length === 0 ? (
          <div className={b.empty}>
            <p className={s.prose}>
              The first articles are on their way. Until then, the library has the videos they are written from.
            </p>
            <div style={{ marginTop: 22 }}>
              <Link href="/library" className={`${s.btn} ${s.btnGhost}`}>The library &rarr;</Link>
            </div>
          </div>
        ) : (
          <div className={b.grid}>
            {posts.map((p, i) => (
              <Link
                key={p.slug}
                href={`/blog/${p.slug}`}
                className={`${b.card} ${i === 0 ? b.feature : ""}`}
              >
                {p.sample && <span className={b.sample}>Sample, preview only</span>}
                <span className={b.meta}>
                  {postDate(p.date)} &middot; {p.minutes} min read
                </span>
                <h2>{p.title}</h2>
                {p.description && <p>{p.description}</p>}
                <span className={b.read}>Read it &rarr;</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
