import { logRepository, } from "../repositories/log.repository.js";
import { validateLogBatch } from "../utils/validation.js";
import { encodeCursor } from "../utils/cursor.js";
export class LogService {
    buffer = [];
    BATCH_SIZE = 5000;
    FLUSH_INTERVAL_MS = 25;
    timer = null;
    isFlushing = false;
    constructor() {
        this.timer = setInterval(() => {
            void this.flush();
        }, this.FLUSH_INTERVAL_MS);
    }
    async flush() {
        if (this.buffer.length === 0 || this.isFlushing)
            return;
        this.isFlushing = true;
        const logsToInsert = this.buffer.splice(0, this.BATCH_SIZE);
        try {
            await logRepository.insertBatch(logsToInsert);
        }
        catch (err) {
            console.error("Error flushing log buffer:", err);
            this.buffer.unshift(...logsToInsert);
        }
        finally {
            this.isFlushing = false;
        }
    }
    async processBatch(rawLogs) {
        const { validLogs, rejected } = validateLogBatch(rawLogs);
        if (validLogs.length > 0) {
            this.buffer.push(...validLogs);
            if (this.buffer.length >= this.BATCH_SIZE) {
                void this.flush();
            }
        }
        return {
            accepted: validLogs.length,
            rejected,
        };
    }
    async getLogs(params) {
        if (this.buffer.length > 0) {
            await this.flush();
        }
        const rawResults = await logRepository.queryLogs(params);
        if (rawResults.length > params.limit) {
            const actualResults = rawResults.slice(0, params.limit);
            const lastItem = actualResults[actualResults.length - 1];
            const nextCursor = encodeCursor({
                timestamp: lastItem.timestamp,
                id: lastItem.id,
            });
            return {
                logs: actualResults,
                next_cursor: nextCursor,
            };
        }
        return {
            logs: rawResults,
            next_cursor: null,
        };
    }
    async aggregateLogs(params) {
        if (this.buffer.length > 0) {
            await this.flush();
        }
        return await logRepository.aggregateLogs(params);
    }
}
export const logService = new LogService();
//# sourceMappingURL=log.service.js.map