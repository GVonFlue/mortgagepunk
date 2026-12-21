import { notFound } from "next/navigation";
import AnnouncementBar from "@/components/layout/AnnouncementBar";
import SiteNav from "@/components/layout/SiteNav";
import SiteFooter from "@/components/layout/SiteFooter";
import BlogArticle from "@/components/sections/BlogArticle";
import { getPost, getPosts } from "@/lib/blog";
import { pageMeta } from "@/lib/meta";

/* Only articles that exist as files are pages. Anything else is a 404. */
export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getPosts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getPost(slug);
  return pageMeta({
    title: p ? p.title : "The Blog",
    description: p?.description || "Straight talk on money from Mortgage Punk.",
    path: `/blog/${slug}`,
    // Samples only exist on previews, and are never indexed.
    index: !p?.sample,
  });
}

export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();
  const more = (await getPosts()).filter((p) => p.slug !== slug).slice(0, 3);
  return (
    <>
      <AnnouncementBar />
      <SiteNav />
      <BlogArticle post={post} more={more} />
      <SiteFooter />
    </>
  );
}
