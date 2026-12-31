import { isValidSlug } from "@/lib/tenant";

/** Lets the order screen be added to a tablet's or computer's home screen as its own app. */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/board/[slug]/manifest.webmanifest">,
) {
  const { slug } = await params;
  if (!isValidSlug(slug)) return new Response(null, { status: 404 });
  return Response.json(
    {
      id: `/board/${slug}`,
      name: "LowGear Orders",
      short_name: "Orders",
      start_url: `/board/${slug}`,
      scope: `/`,
      display: "standalone",
      background_color: "#1f1026",
      theme_color: "#1f1026",
      icons: [192, 512].map((size) => ({
        src: `/icons/orders-${size}.png`,
        sizes: `${size}x${size}`,
        type: "image/png",
        purpose: "any maskable",
      })),
    },
    { headers: { "Content-Type": "application/manifest+json" } },
  );
}
