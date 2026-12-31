import { mutation, query } from './_generated/server';
import { v } from 'convex/values';

export const getByCode = query({
  args: { codeHash: v.string() },
  handler: async (ctx, args) => {
    const row = await ctx.db
      .query("workspaces")
      .withIndex("by_code", (q) => q.eq("codeHash", args.codeHash))
      .first();
    if (!row) return null;
    return { name: row.name, snapshot: row.snapshot, savedAt: row.savedAt };
  }
});

export const save = mutation({
  args: {
    codeHash: v.string(),
    name: v.string(),
    snapshot: v.string(),
    savedAt: v.number()
  },
  handler: async (ctx, args) => {
    if (args.snapshot.length > 1_500_000) {
      throw new Error("Workspace snapshot is larger than the 1.5 MB sync limit.");
    }
    const row = await ctx.db
      .query("workspaces")
      .withIndex("by_code", (q) => q.eq("codeHash", args.codeHash))
      .first();
    if (row) {
      // Skip the write when the snapshot did not change (auto-save sends repeats).
      if (row.snapshot === args.snapshot && row.name === args.name) {
        return { id: row._id, created: false };
      }
      await ctx.db.patch(row._id, {
        name: args.name,
        snapshot: args.snapshot,
        savedAt: args.savedAt,
        updatedAt: Date.now()
      });
      return { id: row._id, created: false };
    }
    const id = await ctx.db.insert("workspaces", {
      codeHash: args.codeHash,
      name: args.name,
      snapshot: args.snapshot,
      savedAt: args.savedAt,
      updatedAt: Date.now()
    });
    return { id, created: true };
  }
});

export const stats = query({
  args: {},
  handler: async (ctx) => {
    const workspaces = await ctx.db.query("workspaces").take(1000);
    return { workspaces: workspaces.length };
  }
});
