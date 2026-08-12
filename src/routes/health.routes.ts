import { FastifyInstance } from "fastify";
import { logRepository } from "../repositories/log.repository.js";

let isAppReady = false;

export function setAppReady(status: boolean) {
  isAppReady = status;
}

export async function healthRoutes(fastify: FastifyInstance) {
  fastify.get("/health", async (request, reply) => {
    const dbHealthy = await logRepository.isHealthy();

    if (isAppReady && dbHealthy) {
      return reply.status(200).send({ status: "ok" });
    }

    return reply.status(503).send({
      status: "unhealthy",
      reason: !isAppReady
        ? "Migrations or initialization in progress"
        : "Database connection down",
    });
  });
}
