import { mutation } from './_generated/server';
import { v } from 'convex/values';

export const join = mutation({
  args: { email: v.string(), plan: v.string(), note: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const email = args.email.trim().toLowerCase();
    if (!email.includes("@") || email.length < 5) throw new Error("Enter a valid email address.");
    const existing = await ctx.db.query("waitlist").withIndex("by_email", (q) => q.eq("email", email)).first();
    if (existing) return { ok: true, existing: true };
    await ctx.db.insert("waitlist", { email, plan: args.plan, note: args.note, createdAt: Date.now() });
    return { ok: true, existing: false };
  }
});
