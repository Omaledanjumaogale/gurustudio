import { defineSchema, defineTable } from 'convex/server';
import { v } from 'convex/values';

export default defineSchema({
  workspaces: defineTable({
    codeHash: v.string(),
    name: v.string(),
    snapshot: v.string(),
    savedAt: v.number(),
    updatedAt: v.number()
  }).index("by_code", ["codeHash"]),
  waitlist: defineTable({
    email: v.string(),
    plan: v.string(),
    note: v.optional(v.string()),
    createdAt: v.number()
  }).index("by_email", ["email"]),
  events: defineTable({
    workspaceId: v.optional(v.string()),
    name: v.string(),
    detail: v.optional(v.string()),
    at: v.number()
  }).index("by_name", ["name"])
});
