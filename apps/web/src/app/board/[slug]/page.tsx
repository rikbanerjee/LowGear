import { boardFeedSchema } from "@lowgear/ordering";
import type { Metadata, Viewport } from "next";
import { BoardScreen } from "@/components/board/board";
import { requireRestaurant } from "@/lib/admin";
import "@/components/board/board.css";

export async function generateMetadata({ params }: PageProps<"/board/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: "Orders",
    robots: { index: false },
    manifest: `/board/${slug}/manifest.webmanifest`,
    icons: { icon: "/icon.svg", apple: "/icons/orders-192.png" },
    appleWebApp: { capable: true, title: "Orders", statusBarStyle: "black-translucent" },
  };
}
export const viewport: Viewport = { themeColor: "#1f1026", viewportFit: "cover" };

export default async function BoardPage({ params }: PageProps<"/board/[slug]">) {
  const { slug } = await params;
  const r = await requireRestaurant(slug, `/board/${slug}`);
  // Not live yet: that starts with the tap that turns the sound on.
  const { data, error } = await r.client.rpc("board_feed", {
    target: r.id,
    session: crypto.randomUUID(),
    live: false,
  });
  if (error) throw new Error(`Could not load orders: ${error.message}`);
  return (
    <BoardScreen
      slug={r.slug}
      id={r.id}
      name={r.name}
      timeZone={r.timezone}
      pickupMinutes={r.pickup_minutes}
      first={boardFeedSchema.parse(data)}
    />
  );
}
