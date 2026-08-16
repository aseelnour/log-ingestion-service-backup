const VALID_BUCKETS = new Set(["1m", "5m", "1h", "1d"]);
const VALID_LEVELS = new Set(["debug", "info", "warn", "error"]);
const VALID_GROUP_BY = new Set(["service", "level"]);
export function parseAndValidateAggregateParams(query) {
    if (!query.bucket || typeof query.bucket !== "string") {
        return {
            error: "'bucket' is required.",
        };
    }
    if (!VALID_BUCKETS.has(query.bucket)) {
        return {
            error: `Invalid bucket: '${query.bucket}'. Supported values: 1m, 5m, 1h, 1d`,
        };
    }
    if (!query.since || typeof query.since !== "string") {
        return {
            error: "'since' is required.",
        };
    }
    const sinceDate = new Date(query.since);
    if (Number.isNaN(sinceDate.getTime())) {
        return {
            error: "Invalid 'since' timestamp format.",
        };
    }
    if (!query.until || typeof query.until !== "string") {
        return {
            error: "'until' is required.",
        };
    }
    const untilDate = new Date(query.until);
    if (Number.isNaN(untilDate.getTime())) {
        return {
            error: "Invalid 'until' timestamp format.",
        };
    }
    if (untilDate <= sinceDate) {
        return {
            error: "'until' parameter must be strictly later than 'since' parameter.",
        };
    }
    let level;
    if (query.level !== undefined) {
        if (typeof query.level !== "string" || !VALID_LEVELS.has(query.level)) {
            return {
                error: `Invalid level filter: '${String(query.level)}'`,
            };
        }
        level = query.level;
    }
    let groupBy;
    if (query.group_by !== undefined) {
        if (typeof query.group_by !== "string" ||
            !VALID_GROUP_BY.has(query.group_by)) {
            return {
                error: `Invalid group_by: '${String(query.group_by)}'. Supported values: service, level`,
            };
        }
        groupBy = query.group_by;
    }
    const attributes = {};
    for (const [key, value] of Object.entries(query)) {
        if (key.startsWith("attr.") && key.length > 5) {
            attributes[key.slice(5)] = String(value);
        }
    }
    return {
        params: {
            bucket: query.bucket,
            service: typeof query.service === "string" ? query.service : undefined,
            level,
            since: sinceDate.toISOString(),
            until: untilDate.toISOString(),
            q: typeof query.q === "string" ? query.q : undefined,
            attributes,
            groupBy,
        },
    };
}
//# sourceMappingURL=aggregate-validation.js.map