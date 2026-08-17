import {
  logRepository,
  type AggregateResult,
  type LogQueryResult,
} from "../repositories/log.repository.js";
import type { ParsedAggregateParams } from "../utils/aggregate-validation.js";
import type { ParsedQueryParams } from "../utils/query-validation.js";
import { validateLogBatch } from "../utils/validation.js";
import { encodeCursor } from "../utils/cursor.js";
import { randomUUID } from "node:crypto";

export interface BatchProcessResult {
  accepted: number;
  rejected: Array<{
    index: number;
    reason: string;
  }>;
}

export class LogService {
  private buffer: any[] = [];
  private readonly BATCH_SIZE = 500;
  private readonly FLUSH_INTERVAL_MS = 5000;
  private timer: NodeJS.Timeout | null = null;
  private isFlushing = false;

  constructor() {
    this.timer = setInterval(() => {
      void this.flush();
    }, this.FLUSH_INTERVAL_MS);
  }

  public async flush(): Promise<void> {
    if (this.buffer.length === 0 || this.isFlushing) return;

    this.isFlushing = true;
    const logsToInsert = this.buffer.splice(0, this.buffer.length); // تفريغ جميع اللوجات المتوفرة فوراً

    try {
      await logRepository.insertBatch(logsToInsert);
    } catch (err) {
      console.error("Error flushing log buffer:", err);
      // إعادة اللوجات للذاكرة عند الفشل لتفادي ضياع البيانات
      this.buffer.unshift(...logsToInsert);
    } finally {
      this.isFlushing = false;
    }
  }

  async processBatch(rawLogs: unknown[]): Promise<BatchProcessResult> {
    const { validLogs, rejected } = validateLogBatch(rawLogs);

    if (validLogs.length > 0) {
      const preparedLogs = validLogs.map((log: any) => ({
        id: log.id || randomUUID(),
        ...log,
      }));

      this.buffer.push(...preparedLogs);

      if (this.buffer.length >= this.BATCH_SIZE) {
        await this.flush();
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
    await this.flush();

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
    await this.flush();
    return await logRepository.aggregateLogs(params);
  }
  async searchLogs(params: {
    query: string;
    service?: string;
    level?: string;
    start_time?: string;
    end_time?: string;
    limit: number;
    cursor?: string;
  }) {
    await this.flush();
    return await logRepository.searchLogs(params);
  }
}

export const logService = new LogService();
