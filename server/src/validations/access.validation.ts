import { z } from "zod";

export const updateEmployeeAccessSchema = z.object({
  body: z.object({
    pages: z
      .array(
        z.object({
          resourceKey: z.string().min(1, "resourceKey is required"),
          allowedActions: z.array(z.string()).default([]),
          scope: z.enum(["all", "assigned", "department", "own"]).optional(),
        })
      )
      .max(200),
  }),
});

export const updateEmployeeStatusSchema = z.object({
  body: z.object({
    status: z.enum(["active", "suspended", "deactivated"]),
  }),
});
