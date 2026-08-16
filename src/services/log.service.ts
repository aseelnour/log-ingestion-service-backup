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
  private buffer: any[] = [];
  private readonly BATCH_SIZE = 1000;
  private readonly FLUSH_INTERVAL_MS = 50;
  private timer: NodeJS.Timeout | null = null;

  constructor() {
    this.timer = setInterval(() => {
      void this.flush();
    }, this.FLUSH_INTERVAL_MS);
  }

  public async flush(): Promise<void> {
    if (this.buffer.length === 0) return;

    const logsToInsert = [...this.buffer];
    this.buffer = [];

    try {
      await logRepository.insertBatch(logsToInsert);
    } catch (err) {
      console.error("Error flushing log buffer to database:", err);
    }
  }

  async processBatch(rawLogs: unknown[]): Promise<BatchProcessResult> {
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
