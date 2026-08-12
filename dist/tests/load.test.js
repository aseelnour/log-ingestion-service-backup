import { pool } from "../db/index.js";
async function runLoadTest() {
    console.log(" Starting High-Throughput Load Test...");
    const totalLogs = 1_000_000;
    const batchSize = 5_000;
    const services = [
        "auth-service",
        "payment-service",
        "user-service",
        "order-service",
    ];
    const levels = ["info", "warn", "error", "debug"];
    console.log(` Ingesting ${totalLogs.toLocaleString()} logs in batches of ${batchSize}...`);
    const startTime = Date.now();
    for (let i = 0; i < totalLogs; i += batchSize) {
        const values = [];
        const valueTuples = [];
        let paramIdx = 1;
        for (let j = 0; j < batchSize; j++) {
            const logIdx = i + j;
            const timestamp = new Date(Date.now() - Math.floor(Math.random() * 86400000 * 3)).toISOString();
            const level = levels[logIdx % levels.length];
            const service = services[logIdx % services.length];
            const message = `Transaction processed successfully for request #${logIdx}`;
            const attributes = JSON.stringify({
                req_id: logIdx,
                env: logIdx % 2 === 0 ? "production" : "staging",
            });
            valueTuples.push(`($${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++}, $${paramIdx++})`);
            values.push(timestamp, level, service, message, attributes);
        }
        const insertQuery = `
      INSERT INTO logs (timestamp, level, service, message, attributes)
      VALUES ${valueTuples.join(", ")};
    `;
        await pool.query(insertQuery, values);
        process.stdout.write(`\rProgress: ${(((i + batchSize) / totalLogs) * 100).toFixed(0)}% (${(i + batchSize).toLocaleString()} logs inserted)`);
    }
    const durationSec = (Date.now() - startTime) / 1000;
    const rps = Math.round(totalLogs / durationSec);
    console.log(`\n\n Load Test Completed!`);
    console.log(` Total Time: ${durationSec.toFixed(2)} seconds`);
    console.log(` Throughput Rate: ${rps.toLocaleString()} logs/second`);
    await pool.end();
}
runLoadTest().catch(console.error);
//# sourceMappingURL=load.test.js.map