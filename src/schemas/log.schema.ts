import { z } from "zod";

const maxFutureTime = () => new Date(Date.now() + 5 * 60 * 1000);

export const singleLogSchema = z.object({
  timestamp: z
    .string({ message: "timestamp is required and must be a string" })
    .datetime({ message: "timestamp must be a valid ISO 8601 string" })
    .refine((val) => new Date(val) <= maxFutureTime(), {
      message: "timestamp cannot be more than 5 minutes in the future",
    }),

  level: z.enum(["debug", "info", "warn", "error"], {
    message: "invalid level. Must be 'debug', 'info', 'warn', or 'error'",
  }),
  service: z
    .string({ message: "service is required and must be a string" })
    .trim()
    .min(1, { message: "service is required and must be a non-empty string" }),

  message: z
    .string({ message: "message is required and must be a string" })
    .trim()
    .min(1, { message: "message is required and must be a non-empty string" }),

  attributes: z
    .record(
      z.string(),
      z.union([z.string(), z.number(), z.boolean()], {
        message:
          "attributes values must be primitive (string, number, or boolean)",
      }),
    )
    .refine((value) => !Array.isArray(value), {
      message: "attributes must be a flat object",
    })
    .optional(),
});

export type ValidatedLogInput = z.infer<typeof singleLogSchema>;

export interface IngestLogsBody {
  logs: unknown[];
}
