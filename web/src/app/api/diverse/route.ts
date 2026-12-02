import { talent } from "@/lib/graft";
import { fail, num, ok, str, strs } from "@/lib/http";

export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  try {
    return ok(await talent.shortlistDiverse(str(b.query), strs(b.skills), num(b.maxDayRate), num(b.diversity, 0.5), num(b.limit, 6)));
  } catch (e) {
    return fail(e);
  }
}
