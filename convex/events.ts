import { mutation } from './_generated/server';
import { v } from 'convex/values';

export const record = mutation({
  args: { workspaceId: v.optional(v.string()), name: v.string(), detail: v.optional(v.string()) },
  handler: async (ctx, args) => {
    await ctx.db.insert("events", { ...args, at: Date.now() });
    return { ok: true };
  }
});
