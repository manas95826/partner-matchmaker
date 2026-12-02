import { talent } from "@/lib/graft";
import { fail, num, ok, str } from "@/lib/http";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  try {
    return ok(await talent.findSimilar(num(b.id), num(b.maxDayRate), str(b.availableBy), num(b.limit, 4)));
  } catch (e) {
    return fail(e);
  }
}
