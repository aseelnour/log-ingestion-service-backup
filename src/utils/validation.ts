import { singleLogSchema, ValidatedLogInput } from "../schemas/log.schema.js";

export interface ValidationResult {
  validLogs: ValidatedLogInput[];
  rejected: Array<{ index: number; reason: string }>;
}

export function validateLogBatch(rawLogs: unknown[]): ValidationResult {
  const validLogs: ValidatedLogInput[] = [];
  const rejected: Array<{ index: number; reason: string }> = [];

  for (let i = 0; i < rawLogs.length; i++) {
    const entry = rawLogs[i];
    const result = singleLogSchema.safeParse(entry);

    if (result.success) {
      validLogs.push(result.data);
    } else {
      const issue = result.error.issues[0];
      rejected.push({
        index: i,
        reason: issue ? issue.message : "invalid log entry format",
      });
    }
  }

  return { validLogs, rejected };
}
