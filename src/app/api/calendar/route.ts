import { releases } from "@/lib/heat";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const res = await fetch(
      "https://www.bls.gov/schedule/news_release/bls.ics",
      { next: { revalidate: 3600 }, signal: AbortSignal.timeout(10000) },
    );
    if (!res.ok) throw Error();
    return Response.json(releases(await res.text()));
  } catch {
    return Response.json({ error: "Calendar unavailable" }, { status: 503 });
  }
}
