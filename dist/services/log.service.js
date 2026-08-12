import { logRepository } from "../repositories/log.repository.js";
import { validateLogBatch } from "../utils/validation.js";
import { encodeCursor } from "../utils/cursor.js";
export class LogService {
  async processBatch(rawLogs) {
    const { validLogs, rejected } = validateLogBatch(rawLogs);
    if (validLogs.length > 0) {
      await logRepository.insertBatch(validLogs);
    }
    return {
      accepted: validLogs.length,
      rejected,
    };
  }
  async getLogs(params) {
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
    return await logRepository.aggregateLogs(params);
  }
}
export const logService = new LogService();
