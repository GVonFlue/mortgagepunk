import AnnouncementBar from "@/components/layout/AnnouncementBar";
import SiteNav from "@/components/layout/SiteNav";
import SiteFooter from "@/components/layout/SiteFooter";
import BlogIndex from "@/components/sections/BlogIndex";
import { getPosts } from "@/lib/blog";
import { pageMeta } from "@/lib/meta";

export const metadata = pageMeta({
  title: "The Blog",
  description:
    "Straight talk on mortgages, homeownership and money from Chris Waipa and the Mortgage Punk show. Plain words, no runaround.",
  path: "/blog",
});

export default async function Blog() {
  const posts = await getPosts();
  return (
    <>
      <AnnouncementBar />
      <SiteNav />
      <BlogIndex posts={posts} />
      <SiteFooter />
    </>
  );
}
