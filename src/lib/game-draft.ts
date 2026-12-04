import { z } from "zod";
import { gameModes } from "./games";

// Drafts intentionally accept incomplete fields; starting/saving a game still
// requires the stricter gameDocumentSchema.
export const gameDraftSchema = z.object({
  game: z.object({
    documentType: z.literal("Ойын"),
    title: z.string().max(160),
    subject: z.string().max(120),
    mode: z.enum(gameModes),
    seconds: z.number().min(0).max(300),
    items: z.array(z.object({prompt:z.string().max(500),answer:z.string().max(120)})).min(2).max(40),
  }),
  id: z.uuid().optional(),
  updatedAt: z.iso.datetime({offset:true}).optional(),
});
