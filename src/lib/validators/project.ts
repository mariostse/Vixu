import { z } from "zod";

export const newProjectSchema = z.object({
  sourceUrl: z.string().url("Enter a valid URL"),
});

export type NewProjectInput = z.infer<typeof newProjectSchema>;
