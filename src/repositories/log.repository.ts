import pool from "../db/index.js";
import type { ParsedAggregateParams } from "../utils/aggregate-validation.js";
import type { ParsedQueryParams } from "../utils/query-validation.js";
import type { ValidatedLogInput } from "../schemas/log.schema.js";

export interface LogQueryResult {
  id: string;
  timestamp: string;
  level: string;
  service: string;
  message: string;
  attributes: Record<string, string | number | boolean>;
}

export interface AggregateResult {
  start: string;
  group: string | null;
  count: number;
}

const BUCKET_INTERVAL_MAP = {
  "1m": "1 minute",
  "5m": "5 minutes",
  "1h": "1 hour",
  "1d": "1 day",
} as const;

export class LogRepository {
  async insertBatch(logs: any[]): Promise<void> {
    if (logs.length === 0) return;

    const timestamps = logs.map((l) => l.timestamp);
    const levels = logs.map((l) => l.level);
    const services = logs.map((l) => l.service);
    const messages = logs.map((l) => l.message);
    const attributes = logs.map((l) =>
      JSON.stringify(l.attributes || l.metadata || {}),
    );

    const query = `
    INSERT INTO logs (timestamp, level, service, message, attributes)
    SELECT 
      u.timestamp, 
      u.level, 
      u.service, 
      u.message, 
      u.attributes::jsonb
    FROM UNNEST(
      $1::timestamptz[],
      $2::varchar[],
      $3::varchar[],
      $4::text[],
      $5::text[]
    ) AS u(timestamp, level, service, message, attributes);
  `;

    await pool.query(query, [
      timestamps,
      levels,
      services,
      messages,
      attributes,
    ]);
  }
  async isHealthy(): Promise<boolean> {
    try {
      await pool.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }

  async queryLogs(params: ParsedQueryParams): Promise<LogQueryResult[]> {
    const conditions: string[] = [];
    const values: unknown[] = [];
    let paramIdx = 1;

    if (params.service) {
      conditions.push(`service = $${paramIdx++}`);
      values.push(params.service);
    }

    if (params.level) {
      conditions.push(`level = $${paramIdx++}`);
      values.push(params.level);
    }

    if (params.since) {
      conditions.push(`timestamp >= $${paramIdx++}`);
      values.push(params.since);
    }

    if (params.until) {
      conditions.push(`timestamp < $${paramIdx++}`);
      values.push(params.until);
    }

    if (params.q) {
      conditions.push(`message ILIKE $${paramIdx++}`);
      values.push(`%${params.q}%`);
    }

    for (const [attrKey, attrValue] of Object.entries(params.attributes)) {
      conditions.push(`attributes->>$${paramIdx++} = $${paramIdx++}`);
      values.push(attrKey, attrValue);
    }

    if (params.cursorData) {
      conditions.push(
        `(timestamp, id) < ($${paramIdx++}::timestamptz, $${paramIdx++}::bigint)`,
      );
      values.push(params.cursorData.timestamp, params.cursorData.id);
    }

    const whereClause =
      conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

    const query = `
      SELECT
        id,
        timestamp,
        level,
        service,
        message,
        attributes
      FROM logs
      ${whereClause}
      ORDER BY timestamp DESC, id DESC
      LIMIT $${paramIdx++}
    `;

    values.push(params.limit + 1);

    const result = await pool.query(query, values);

    return result.rows.map((row) => ({
      id: String(row.id),
      timestamp: new Date(row.timestamp).toISOString(),
      level: String(row.level),
      service: String(row.service),
      message: String(row.message),
      attributes: row.attributes ?? {},
    }));
  }

  async aggregateLogs(
    params: ParsedAggregateParams,
  ): Promise<AggregateResult[]> {
    const { bucket, since, until, service, level, q, attributes, groupBy } =
      params;

    const conditions: string[] = ["timestamp >= $1", "timestamp < $2"];

    const queryParams: unknown[] = [since, until];
    let paramIndex = 3;

    if (service) {
      conditions.push(`service = $${paramIndex++}`);
      queryParams.push(service);
    }

    if (level) {
      conditions.push(`level = $${paramIndex++}`);
      queryParams.push(level);
    }

    if (q) {
      conditions.push(`message ILIKE $${paramIndex++}`);
      queryParams.push(`%${q}%`);
    }

    for (const [key, value] of Object.entries(attributes)) {
      conditions.push(`attributes->>$${paramIndex++} = $${paramIndex++}`);
      queryParams.push(key, value);
    }

    const interval = BUCKET_INTERVAL_MAP[bucket];

    const bucketExpression = `
      date_bin(
        '${interval}'::interval,
        timestamp,
        TIMESTAMPTZ '2000-01-01T00:00:00Z'
      )
    `;

    let groupExpression = "NULL::text";

    if (groupBy === "service") {
      groupExpression = "service";
    } else if (groupBy === "level") {
      groupExpression = "level";
    }

    const query = `
      SELECT
        ${bucketExpression} AS start,
        ${groupExpression} AS "group",
        COUNT(*)::int AS count
      FROM logs
      WHERE ${conditions.join(" AND ")}
      GROUP BY
        ${bucketExpression},
        ${groupExpression}
      ORDER BY start ASC
    `;

    const result = await pool.query(query, queryParams);

    return result.rows.map((row) => ({
      start: new Date(row.start).toISOString(),
      group: row.group === null ? null : String(row.group),
      count: Number(row.count),
    }));
  }

  async ensurePartitionsExist(daysAhead: number = 3): Promise<void> {
    const today = new Date();

    for (let i = 0; i <= daysAhead; i++) {
      const targetDate = new Date(today);
      targetDate.setUTCDate(today.getUTCDate() + i);

      const year = targetDate.getUTCFullYear();
      const month = String(targetDate.getUTCMonth() + 1).padStart(2, "0");
      const day = String(targetDate.getUTCDate()).padStart(2, "0");

      const partitionName = `logs_y${year}m${month}d${day}`;

      const startOfDay = `${year}-${month}-${day} 00:00:00+00`;

      const nextDate = new Date(targetDate);
      nextDate.setUTCDate(targetDate.getUTCDate() + 1);

      const nextYear = nextDate.getUTCFullYear();
      const nextMonth = String(nextDate.getUTCMonth() + 1).padStart(2, "0");
      const nextDay = String(nextDate.getUTCDate()).padStart(2, "0");

      const endOfDay = `${nextYear}-${nextMonth}-${nextDay} 00:00:00+00`;

      const existing = await pool.query(
        `
      SELECT 1
      FROM pg_class
      WHERE relname = $1
      LIMIT 1;
      `,
        [partitionName],
      );

      if (existing.rows.length > 0) {
        continue;
      }

      await pool.query("BEGIN");

      try {
        const conflictingRows = await pool.query(
          `
        SELECT COUNT(*)::int AS count
        FROM logs_default
        WHERE timestamp >= $1::timestamptz
          AND timestamp < $2::timestamptz;
        `,
          [startOfDay, endOfDay],
        );

        const count = conflictingRows.rows[0]?.count ?? 0;

        if (count > 0) {
          console.log(
            ` Moving ${count} log(s) from logs_default to ${partitionName}...`,
          );

          await pool.query(`
          CREATE TABLE IF NOT EXISTS ${partitionName}
          (
            LIKE logs INCLUDING ALL
          );
        `);

          await pool.query(
            `
          INSERT INTO ${partitionName}
          SELECT *
          FROM logs_default
          WHERE timestamp >= $1::timestamptz
            AND timestamp < $2::timestamptz;
          `,
            [startOfDay, endOfDay],
          );

          await pool.query(
            `
          DELETE FROM logs_default
          WHERE timestamp >= $1::timestamptz
            AND timestamp < $2::timestamptz;
          `,
            [startOfDay, endOfDay],
          );

          await pool.query(`
          ALTER TABLE ${partitionName}
          ADD CONSTRAINT ${partitionName}_timestamp_check
          CHECK (
            timestamp >= '${startOfDay}'
            AND timestamp < '${endOfDay}'
          );
        `);

          await pool.query(`
          ALTER TABLE logs
          ATTACH PARTITION ${partitionName}
          FOR VALUES FROM ('${startOfDay}')
          TO ('${endOfDay}');
        `);
        } else {
          await pool.query(`
          CREATE TABLE ${partitionName}
          PARTITION OF logs
          FOR VALUES FROM ('${startOfDay}')
          TO ('${endOfDay}');
        `);
        }

        await pool.query("COMMIT");

        console.log(` Partition ready: ${partitionName}`);
      } catch (error) {
        await pool.query("ROLLBACK");
        throw error;
      }
    }
  }

  async cleanupOldPartitions(retentionDays: number = 30): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    const query = `
      SELECT tablename 
      FROM pg_tables 
      WHERE schemaname = 'public' 
        AND tablename LIKE 'logs_y%'
    `;
    const result = await pool.query<{ tablename: string }>(query);
    let droppedCount = 0;

    for (const row of result.rows) {
      const parts = row.tablename.match(/^logs_y(\d{4})m(\d{2})d(\d{2})$/);
      if (parts) {
        const [, year, month, day] = parts;
        const partitionDate = new Date(
          Number(year),
          Number(month) - 1,
          Number(day),
        );

        if (partitionDate < cutoffDate) {
          await pool.query(`DROP TABLE IF EXISTS ${row.tablename} CASCADE;`);
          droppedCount++;
        }
      }
    }

    return droppedCount;
  }

  async searchLogs(params: {
    query: string;
    service?: string;
    level?: string;
    start_time?: string;
    end_time?: string;
    limit: number;
    cursor?: string;
  }): Promise<LogQueryResult[]> {
    const { query, service, level, start_time, end_time, limit, cursor } =
      params;

    let sql = `
    SELECT id, timestamp, level, service, message, attributes
    FROM logs
    WHERE 
      (to_tsvector('simple', message) @@ plainto_tsquery('simple', $1)
      OR message ILIKE $2)
  `;

    const values: any[] = [query, `%${query}%`];
    let paramIndex = 3;

    if (service) {
      sql += ` AND service = $${paramIndex}`;
      values.push(service);
      paramIndex++;
    }

    if (level) {
      sql += ` AND level = $${paramIndex}`;
      values.push(level);
      paramIndex++;
    }

    if (start_time) {
      sql += ` AND timestamp >= $${paramIndex}`;
      values.push(start_time);
      paramIndex++;
    }

    if (end_time) {
      sql += ` AND timestamp <= $${paramIndex}`;
      values.push(end_time);
      paramIndex++;
    }

    sql += ` ORDER BY timestamp DESC, id DESC LIMIT $${paramIndex}`;
    values.push(limit + 1);

    const result = await pool.query(sql, values);
    return result.rows;
  }
}

export const logRepository = new LogRepository();
