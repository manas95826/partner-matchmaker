import { talent } from "@/lib/graft";
import { fail, ok } from "@/lib/http";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  try {
    return ok(await talent.getConsultant(Number(id)));
  } catch (e) {
    return fail(e);
  }
}
