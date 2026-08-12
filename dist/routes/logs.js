import { logService } from "../services/log.service.js";
export async function logRoutes(fastify, options) {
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
}
//# sourceMappingURL=logs.js.map