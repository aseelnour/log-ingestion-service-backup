import { singleLogSchema } from "../schemas/log.schema.js";
export function validateLogBatch(rawLogs) {
    const validLogs = [];
    const rejected = [];
    for (let i = 0; i < rawLogs.length; i++) {
        const entry = rawLogs[i];
        const result = singleLogSchema.safeParse(entry);
        if (result.success) {
            validLogs.push(result.data);
        }
        else {
            const issue = result.error.issues[0];
            rejected.push({
                index: i,
                reason: issue ? issue.message : "invalid log entry format",
            });
        }
    }
    return { validLogs, rejected };
}
//# sourceMappingURL=validation.js.map