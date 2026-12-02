import { talent } from "@/lib/graft";
import { fail, num, ok, str, strs } from "@/lib/http";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  try {
    return ok(
      await talent.findCandidates({
        query: str(b.query),
        skills: strs(b.skills),
        city: str(b.city),
        radiusKm: num(b.radiusKm),
        remoteOk: Boolean(b.remoteOk),
        maxDayRate: num(b.maxDayRate),
        minClearance: str(b.minClearance),
        availableBy: str(b.availableBy),
        languages: strs(b.languages),
        limit: num(b.limit, 9),
      }),
    );
  } catch (e) {
    return fail(e);
  }
}
