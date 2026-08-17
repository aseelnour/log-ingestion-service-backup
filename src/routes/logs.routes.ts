import { FastifyInstance } from "fastify";
import { IngestLogsBody } from "../schemas/log.schema.js";
import { logService } from "../services/log.service.js";
import { parseAndValidateQueryParams } from "../utils/query-validation.js";
import { parseAndValidateAggregateParams } from "../utils/aggregate-validation.js";
import { encodeCursor } from "../utils/cursor.js";

export async function logsRoutes(fastify: FastifyInstance) {
  // POST /logs
  fastify.post<{ Body: IngestLogsBody }>("/logs", async (request, reply) => {
    const body = request.body;

    if (!body || typeof body !== "object" || !Array.isArray(body.logs)) {
      return reply.status(400).send({
        error: 'Invalid body format. Expected JSON object with a "logs" array.',
      });
    }

    const { accepted, rejected } = await logService.processBatch(body.logs);

    if (accepted === 0) {
      return reply.status(400).send({
        accepted,
        rejected,
      });
    }

    return reply.status(200).send({
      accepted,
      rejected,
    });
  });

  // GET /logs/aggregate
  fastify.get("/logs/aggregate", async (request, reply) => {
    const validation = parseAndValidateAggregateParams(
      request.query as Record<string, unknown>,
    );

    if (validation.error) {
      return reply.status(400).send({
        error: validation.error,
      });
    }

    const result = await logService.aggregateLogs(validation.params!);

    return reply.status(200).send(result);
  });

  // GET /logs
  fastify.get("/logs", async (request, reply) => {
    const query = (request.query as Record<string, unknown>) ?? {};
    const { params, error } = parseAndValidateQueryParams(query);

    if (error) {
      return reply.status(400).send({ error });
    }

    const result = await logService.getLogs(params!);
    return reply.status(200).send(result);
  });

  // GET /logs/search
  fastify.get("/logs/search", async (request, reply) => {
    try {
      const query = request.query as {
        q?: string;
        service?: string;
        level?: string;
        start_time?: string;
        end_time?: string;
        limit?: string;
        cursor?: string;
      };

      if (!query.q || typeof query.q !== "string" || query.q.trim() === "") {
        return reply.status(400).send({
          error:
            'Query parameter "q" is required and must be a non-empty string',
        });
      }

      const limit = query.limit ? parseInt(query.limit, 10) : 50;
      if (isNaN(limit) || limit < 1 || limit > 1000) {
        return reply.status(400).send({
          error:
            'Invalid "limit" parameter. Must be a number between 1 and 1000',
        });
      }

      const results = await logService.searchLogs({
        query: query.q.trim(),
        service: query.service,
        level: query.level,
        start_time: query.start_time,
        end_time: query.end_time,
        limit: limit,
        cursor: query.cursor,
      });

      const actualResults = results.slice(0, limit);
      const nextCursor =
        results.length > limit
          ? encodeCursor({
              timestamp: results[limit - 1].timestamp,
              id: results[limit - 1].id,
            })
          : null;

      return reply.status(200).send({
        logs: actualResults,
        next_cursor: nextCursor,
      });
    } catch (error) {
      console.error("Search error:", error);
      throw error;
    }
  });
}
