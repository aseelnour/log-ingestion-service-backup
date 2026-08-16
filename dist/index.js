import Fastify from "fastify";
import dotenv from "dotenv";
import { runMigrations } from "./db/migrate.js";
import { healthRoutes, setAppReady } from "./routes/health.routes.js";
import { logsRoutes } from "./routes/logs.routes.js";
import { logRepository } from "./repositories/log.repository.js";
import { logService } from "./services/log.service.js";
dotenv.config();
const fastify = Fastify({
    logger: true,
});
fastify.register(healthRoutes);
fastify.register(logsRoutes);
fastify.setErrorHandler((error, _request, reply) => {
    fastify.log.error(error);
    if (typeof error === "object" &&
        error !== null &&
        "validation" in error &&
        Array.isArray(error.validation)) {
        const message = "message" in error && typeof error.message === "string"
            ? error.message
            : "Validation error";
        return reply.status(400).send({
            error: message,
        });
    }
    if (error instanceof SyntaxError ||
        (typeof error === "object" &&
            error !== null &&
            "statusCode" in error &&
            error.statusCode === 400 &&
            "message" in error &&
            typeof error.message === "string" &&
            error.message.toLowerCase().includes("json"))) {
        return reply.status(400).send({
            error: "Invalid JSON payload",
        });
    }
    if (typeof error === "object" &&
        error !== null &&
        "statusCode" in error &&
        typeof error.statusCode === "number" &&
        error.statusCode >= 400 &&
        error.statusCode < 500) {
        const message = "message" in error && typeof error.message === "string"
            ? error.message
            : "Bad Request";
        return reply.status(error.statusCode).send({
            error: message,
        });
    }
    return reply.status(500).send({
        error: "Internal Server Error",
    });
});
async function start() {
    try {
        console.log(" Running migrations...");
        await runMigrations();
        setAppReady(true);
        const port = Number(process.env.PORT) || 3000;
        const host = process.env.HOST || "0.0.0.0";
        await fastify.listen({
            port,
            host,
        });
        console.log(` Log Ingestion Service listening on http://${host}:${port}`);
        setupRetentionAndPartitionWorker();
    }
    catch (err) {
        console.error(" Startup Error Details:", err);
        process.exit(1);
    }
}
function setupRetentionAndPartitionWorker() {
    const retentionDays = Number(process.env.RETENTION_DAYS) || 30;
    // Run every 12 hours
    const intervalMs = 12 * 60 * 60 * 1000;
    const runMaintenance = async () => {
        try {
            await logRepository.ensurePartitionsExist(3);
            const dropped = await logRepository.cleanupOldPartitions(retentionDays);
            if (dropped > 0) {
                console.log(` Retention cleanup: Dropped ${dropped} old partition(s).`);
            }
            else {
                console.log(" Retention cleanup: No old partitions to drop.");
            }
        }
        catch (err) {
            console.error(" Partition/Retention maintenance error:", err);
        }
    };
    void runMaintenance();
    setInterval(() => {
        void runMaintenance();
    }, intervalMs);
}
const gracefulShutdown = async (signal) => {
    console.log(`Received ${signal}. Flushing log buffer and shutting down...`);
    try {
        await logService.flush();
        await fastify.close();
        console.log("Graceful shutdown complete.");
        process.exit(0);
    }
    catch (err) {
        console.error("Error during graceful shutdown:", err);
        process.exit(1);
    }
};
process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => void gracefulShutdown("SIGINT"));
start();
//# sourceMappingURL=index.js.map