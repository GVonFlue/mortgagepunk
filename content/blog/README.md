# Blog articles

Each approved article is one file here: `<slug>.json`. A file here is live on
mortgagepunk.com/blog as soon as its pull request is merged and Vercel deploys.

**Only add a file after Chris has approved the article.** The Content Engine
writes these in its `BlogArticle` shape (schema_version 1, see media-engine
`packages/integrations/src/blog.ts`) once an article is approved and has passed
the compliance check. A person still merges the pull request.

Required fields: `schema_version` (1), `slug` (lower-case-with-dashes, same as
the file name), `title`, `meta_description`, `body_md` (Markdown), `faq`
(list of `{q, a}`, may be empty), `author`, `approved_by`, `approved_at`
(ISO date). Optional: `target_keyword`, and `image_src` + `image_alt` for a
photo saved at `public/blog/<name>.jpg`. Extra fields are ignored.

A file that doesn't fit is left off the site, and the build log says why
(`[blog] left off the site: ...`).

To take an article down, delete its file in a pull request.

`content/blog-samples/` holds made-up articles that only show on Vercel
previews and local runs, never in production.
