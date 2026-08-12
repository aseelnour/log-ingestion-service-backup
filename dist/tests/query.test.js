import { pool } from "../db/index.js";
import { logRepository } from "../repositories/log.repository.js";
async function testQueryAndPagination() {
    console.log(" Starting Query API & Cursor Pagination Test...");
    await pool.query("TRUNCATE logs CASCADE;");
    const sameTimestamp = "2026-08-11T12:00:00.000Z";
    for (let i = 1; i <= 5; i++) {
        await pool.query(`INSERT INTO logs (timestamp, level, service, message, attributes) 
       VALUES ($1, $2, $3, $4, $5)`, [
            sameTimestamp,
            i % 2 === 0 ? "error" : "info",
            "query-test-service",
            `Test log message ${i}`,
            JSON.stringify({ test_id: String(i), env: "staging" }),
        ]);
    }
    console.log(" Seeded 5 test logs with IDENTICAL timestamps.");
    const page1Logs = await logRepository.queryLogs({
        service: "query-test-service",
        limit: 2,
        attributes: {},
    });
    console.log(` Page 1 fetched: ${page1Logs.length} raw rows (Limit+1 returned).`);
    if (page1Logs.length < 2) {
        throw new Error(" Page 1 failed to return expected logs!");
    }
    const lastPage1Log = page1Logs[1];
    const cursorData = {
        timestamp: lastPage1Log.timestamp,
        id: lastPage1Log.id,
    };
    const page2Logs = await logRepository.queryLogs({
        service: "query-test-service",
        limit: 2,
        attributes: {},
        cursorData,
    });
    console.log(` Page 2 fetched: ${page2Logs.length} raw rows using cursor.`);
    const page1Ids = page1Logs.slice(0, 2).map((l) => l.id);
    const page2Ids = page2Logs.slice(0, 2).map((l) => l.id);
    const hasDuplicates = page1Ids.some((id) => page2Ids.includes(id));
    if (hasDuplicates) {
        throw new Error(" DUPLICATE LOGS DETECTED BETWEEN PAGES!");
    }
    const attrFiltered = await logRepository.queryLogs({
        limit: 10,
        attributes: { env: "staging" },
    });
    console.log(`🔍 Attribute Filter (env=staging) returned: ${attrFiltered.length} logs.`);
    if (attrFiltered.length === 5) {
        console.log(" SUCCESS: GET /logs & Cursor Pagination are 100% Deterministic & Solid!");
    }
    else {
        throw new Error(" Attribute Filter Test Failed!");
    }
    await pool.end();
}
testQueryAndPagination().catch(console.error);
//# sourceMappingURL=query.test.js.map