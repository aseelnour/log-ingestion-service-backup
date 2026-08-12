# High-Performance Log Ingestion & Aggregation Service

A scalable, production-ready RESTful service built with Node.js, TypeScript, and PostgreSQL designed to handle high-throughput log ingestion, efficient deterministic querying with cursor-based pagination, and fast time-bucketed aggregations.

## Key Features

- High-Throughput Ingestion: Tested to sustain over 6,460 Requests/sec (RPS) under high-load benchmarking.
- PostgreSQL Partitioning Strategy: Implemented daily time-based partitioning (`logs_yYYYYmMmDdd`) to handle high write volumes and achieve automatic Partition Pruning.
- Indexing & Performance Tuning: Optimized query performance by 80x (from `~1800ms` down to `~22ms`) using compound indexes (`service`, `level`, `timestamp`) and achieving Index Only Scan.
- Deterministic Cursor Pagination: Smooth offset-free log filtering and pagination.
- Time-Bucket Aggregation API: Robust `/logs/aggregate` endpoint supporting multi-dimensional filtering (`level`, `service`), interval aggregation (`1m`, `1h`, etc.), and grouping (`group_by=service`).
- Data Retention & Management: Automated partitioning management for efficient log retention policies.
- CI/CD Integration: Automated tests and builds configured via GitHub Actions.

## Architecture & Database Design

The underlying PostgreSQL database leverages daily partitioning on the `timestamp` column.
