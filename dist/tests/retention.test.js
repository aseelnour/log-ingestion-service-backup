import { pool } from "../db/index.js";
import { logRepository } from "../repositories/log.repository.js";
async function testRetention() {
    console.log("🧪 Starting Retention Test...");
    const oldPartitionName = "logs_y2020m01d01";
    await pool.query(`
    CREATE TABLE IF NOT EXISTS ${oldPartitionName} PARTITION OF logs
    FOR VALUES FROM ('2020-01-01 00:00:00+00') TO ('2020-01-02 00:00:00+00');
  `);
    console.log(` Created test old partition: ${oldPartitionName}`);
    await pool.query(`
    INSERT INTO logs (timestamp, level, service, message)
    VALUES ('2020-01-01T10:00:00Z', 'info', 'test-old', 'Old log to be purged');
  `);
    const droppedCount = await logRepository.cleanupOldPartitions(30);
    console.log(` Dropped partitions count: ${droppedCount}`);
    const checkRes = await pool.query(`
    SELECT tablename FROM pg_tables 
    WHERE tablename = '${oldPartitionName}';
  `);
    if (checkRes.rows.length === 0 && droppedCount > 0) {
        console.log(" SUCCESS: Old partition was successfully purged via Retention Policy!");
    }
    else {
        console.error(" FAILED: Old partition still exists!");
    }
    await pool.end();
}
testRetention().catch(console.error);
//# sourceMappingURL=retention.test.js.map