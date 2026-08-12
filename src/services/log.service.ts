import {
  logRepository,
  type AggregateResult,
  type LogQueryResult,
} from "../repositories/log.repository.js";
import type { ParsedAggregateParams } from "../utils/aggregate-validation.js";
import type { ParsedQueryParams } from "../utils/query-validation.js";
import { validateLogBatch } from "../utils/validation.js";
import { encodeCursor } from "../utils/cursor.js";

export interface BatchProcessResult {
  accepted: number;
  rejected: Array<{
    index: number;
    reason: string;
  }>;
}

export class LogService {
  async processBatch(rawLogs: unknown[]): Promise<BatchProcessResult> {
    const { validLogs, rejected } = validateLogBatch(rawLogs);

    if (validLogs.length > 0) {
      await logRepository.insertBatch(validLogs);
    }

    return {
      accepted: validLogs.length,
      rejected,
    };
  }

  async getLogs(params: ParsedQueryParams): Promise<{
    logs: LogQueryResult[];
    next_cursor: string | null;
  }> {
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

  async aggregateLogs(
    params: ParsedAggregateParams,
  ): Promise<AggregateResult[]> {
    return await logRepository.aggregateLogs(params);
  }
}

export const logService = new LogService();
