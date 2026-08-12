import { FastifyInstance } from "fastify";
import { IngestLogsBody } from "../schemas/log.schema.js";
import { logService } from "../services/log.service.js";
import { parseAndValidateQueryParams } from "../utils/query-validation.js";
import { parseAndValidateAggregateParams } from "../utils/aggregate-validation.js";

export async function logsRoutes(fastify: FastifyInstance) {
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

  fastify.get("/logs", async (request, reply) => {
    const query = (request.query as Record<string, unknown>) ?? {};
    const { params, error } = parseAndValidateQueryParams(query);

    if (error) {
      return reply.status(400).send({ error });
    }

    const result = await logService.getLogs(params!);
    return reply.status(200).send(result);
  });
}
