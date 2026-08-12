import { pool } from "../db/index.js";
const BASE_URL = process.env.TEST_BASE_URL || "http://localhost:8080";
let passed = 0;
let failed = 0;
function pass(name) {
    passed++;
    console.log(` PASS: ${name}`);
}
function fail(name, details) {
    failed++;
    console.error(` FAIL: ${name}`);
    if (details) {
        console.error(details);
    }
}
async function request(path, options = {}) {
    const response = await fetch(`${BASE_URL}${path}`, options);
    const text = await response.text();
    let body = null;
    try {
        body = text ? JSON.parse(text) : null;
    }
    catch {
        body = text;
    }
    return {
        status: response.status,
        body,
        text,
    };
}
async function testLimitValidation() {
    console.log("\n LIMIT VALIDATION TESTS");
    // limit=abc
    try {
        const res = await request("/logs?limit=abc");
        if (res.status === 200 || res.status === 400) {
            pass(`limit=abc handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`limit=abc returned unexpected HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("limit=abc caused unexpected exception", err);
    }
    // limit=0
    try {
        const res = await request("/logs?limit=0");
        if (res.status === 200 || res.status === 400) {
            pass(`limit=0 handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`limit=0 returned unexpected HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("limit=0 caused unexpected exception", err);
    }
    // limit=10000
    try {
        const res = await request("/logs?limit=10000");
        if (res.status === 200 || res.status === 400) {
            pass(`limit=10000 handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`limit=10000 returned unexpected HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("limit=10000 caused unexpected exception", err);
    }
    // limit negative
    try {
        const res = await request("/logs?limit=-1");
        if (res.status === 200 || res.status === 400) {
            pass(`negative limit handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`negative limit returned unexpected HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("negative limit caused unexpected exception", err);
    }
}
async function testDateRanges() {
    console.log("\n DATE RANGE TESTS");
    // until < since
    try {
        const res = await request("/logs?since=2026-08-12T00:00:00Z&until=2026-08-11T00:00:00Z");
        if (res.status === 200 || res.status === 400) {
            pass(`until < since handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`until < since returned unexpected HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("until < since caused unexpected exception", err);
    }
    // until == since
    try {
        const timestamp = "2026-08-11T12:00:00Z";
        const res = await request(`/logs?since=${encodeURIComponent(timestamp)}&until=${encodeURIComponent(timestamp)}`);
        if (res.status === 200 || res.status === 400) {
            pass(`until == since handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`until == since returned unexpected HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("until == since caused unexpected exception", err);
    }
    // invalid date
    try {
        const res = await request("/logs?since=not-a-date&until=also-not-a-date");
        if (res.status === 200 || res.status === 400) {
            pass(`invalid dates handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`invalid dates returned unexpected HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("invalid dates caused unexpected exception", err);
    }
}
async function testCursor() {
    console.log("\n CURSOR TESTS");
    try {
        const res = await request("/logs?cursor=THIS_IS_NOT_A_VALID_CURSOR");
        if (res.status !== 500) {
            pass(`malformed cursor handled without HTTP 500 (HTTP ${res.status})`);
        }
        else {
            fail("malformed cursor caused HTTP 500", res.body);
        }
    }
    catch (err) {
        fail("malformed cursor caused unexpected exception", err);
    }
}
async function testEmptyIngestion() {
    console.log("\n INGESTION TESTS");
    try {
        const res = await request("/logs", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                logs: [],
            }),
        });
        if (res.status >= 200 && res.status < 500) {
            pass(`empty logs array handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`empty logs array returned HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("empty logs array caused unexpected exception", err);
    }
}
async function testMissingMessage() {
    try {
        const res = await request("/logs", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                logs: [
                    {
                        timestamp: "2026-08-12T00:00:00Z",
                        level: "error",
                        service: "edge-case-test",
                        attributes: {},
                    },
                ],
            }),
        });
        if (res.status >= 200 && res.status < 500) {
            pass(`missing message handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`missing message returned HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("missing message caused unexpected exception", err);
    }
}
async function testMissingTimestamp() {
    try {
        const res = await request("/logs", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                logs: [
                    {
                        level: "error",
                        service: "edge-case-test",
                        message: "Missing timestamp test",
                        attributes: {},
                    },
                ],
            }),
        });
        if (res.status >= 200 && res.status < 500) {
            pass(`missing timestamp handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`missing timestamp returned HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("missing timestamp caused unexpected exception", err);
    }
}
async function testUnknownLevel() {
    try {
        const res = await request("/logs", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                logs: [
                    {
                        timestamp: "2026-08-12T00:00:00Z",
                        level: "UNKNOWN_LEVEL",
                        service: "edge-case-test",
                        message: "Unknown level test",
                        attributes: {},
                    },
                ],
            }),
        });
        if (res.status >= 200 && res.status < 500) {
            pass(`unknown level handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`unknown level returned HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("unknown level caused unexpected exception", err);
    }
}
async function testMalformedJson() {
    try {
        const response = await fetch(`${BASE_URL}/logs`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: '{"logs":[}',
        });
        const text = await response.text();
        if (response.status !== 500) {
            pass(`malformed JSON handled without HTTP 500 (HTTP ${response.status})`);
        }
        else {
            fail(`malformed JSON caused HTTP 500`, text);
        }
    }
    catch (err) {
        fail("malformed JSON caused network/unexpected exception", err);
    }
}
async function testVeryLargePayload() {
    try {
        const logs = Array.from({ length: 100 }, (_, index) => ({
            timestamp: new Date(Date.UTC(2026, 7, 12, 1, 0, index)).toISOString(),
            level: "info",
            service: "edge-case-test",
            message: `Large payload test ${index}`,
            attributes: {
                test: true,
                index,
            },
        }));
        const res = await request("/logs", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ logs }),
        });
        if (res.status >= 200 && res.status < 500) {
            pass(`100-log payload handled safely (HTTP ${res.status})`);
        }
        else {
            fail(`100-log payload returned HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("large payload caused unexpected exception", err);
    }
}
async function testHealth() {
    console.log("\n HEALTH CHECK");
    try {
        const res = await request("/health");
        if (res.status === 200) {
            pass("health endpoint is healthy");
        }
        else {
            fail(`health endpoint returned HTTP ${res.status}`, res.body);
        }
    }
    catch (err) {
        fail("health endpoint failed", err);
    }
}
async function main() {
    console.log(" Starting COMPLETE Edge Cases & Robustness Test...");
    console.log(` Base URL: ${BASE_URL}`);
    await testHealth();
    await testLimitValidation();
    await testDateRanges();
    await testCursor();
    await testEmptyIngestion();
    await testMissingMessage();
    await testMissingTimestamp();
    await testUnknownLevel();
    await testMalformedJson();
    await testVeryLargePayload();
    console.log("\n========================================");
    console.log(" EDGE CASE TEST SUMMARY");
    console.log("========================================");
    console.log(` Passed: ${passed}`);
    console.log(` Failed: ${failed}`);
    console.log("========================================");
    if (failed > 0) {
        console.error(" Edge Cases are NOT fully complete.");
        process.exitCode = 1;
    }
    else {
        console.log(" ALL EDGE CASE TESTS PASSED!");
        process.exitCode = 0;
    }
    await pool.end();
}
main().catch(async (err) => {
    console.error(" Fatal test error:", err);
    try {
        await pool.end();
    }
    catch { }
    process.exit(1);
});
//# sourceMappingURL=edge-cases.test.js.map