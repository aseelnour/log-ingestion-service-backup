import { logService } from "../services/log.service.js";
import { parseAndValidateQueryParams } from "../utils/query-validation.js";
import { parseAndValidateAggregateParams } from "../utils/aggregate-validation.js";
export async function logsRoutes(fastify) {
    fastify.post("/logs", async (request, reply) => {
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
        const validation = parseAndValidateAggregateParams(request.query);
        if (validation.error) {
            return reply.status(400).send({
                error: validation.error,
            });
        }
        const result = await logService.aggregateLogs(validation.params);
        return reply.status(200).send(result);
    });
    fastify.get("/logs", async (request, reply) => {
        const query = request.query ?? {};
        const { params, error } = parseAndValidateQueryParams(query);
        if (error) {
            return reply.status(400).send({ error });
        }
        const result = await logService.getLogs(params);
        return reply.status(200).send(result);
    });
}
//# sourceMappingURL=logs.routes.js.map