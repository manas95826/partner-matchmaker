import { talent } from "@/lib/graft";
import { fail, num, ok, str, strs } from "@/lib/http";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  try {
    return ok(await talent.assembleTeam(str(b.brief), strs(b.roles), str(b.city), num(b.maxDayRate), str(b.minClearance), str(b.availableBy)));
  } catch (e) {
    return fail(e);
  }
}
