import EmbedChat from "@/components/chat/EmbedChat";
import { embedSite } from "@/lib/embed";

export const metadata = {
  title: "Ask Mortgage Punk",
  robots: { index: false, follow: false },
};

/**
 * /embed/chat — the assistant alone, to be shown in a frame on another site
 * (mortgagepunklive.com). Not linked from anywhere on this site and not
 * indexed. Which sites may frame it: lib/embed.ts and next.config.ts.
 */
export default async function EmbedChatPage({
  searchParams,
}: {
  searchParams: Promise<{ site?: string }>;
}) {
  const { site } = await searchParams;
  return <EmbedChat site={embedSite(site) ?? "unknown"} />;
}
