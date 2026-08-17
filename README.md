# High-Performance Log Ingestion & Aggregation Service

A scalable, production-ready RESTful service built with **Node.js**, **TypeScript**, and **PostgreSQL** designed to handle high-throughput log ingestion, efficient deterministic querying with cursor-based pagination, and fast time-bucketed aggregations.

---

## 🛠️ Tech Stack

- **Runtime:** Node.js (v20)
- **Language:** TypeScript
- **Framework:** Fastify
- **Database:** PostgreSQL (v15)
- **Containerization:** Docker & Docker Compose
- **Testing:** Tap

---

## 🚀 Getting Started

### Prerequisites

- Docker & Docker Compose
- Node.js v20+ (for local development)

### Installation

1. **Clone the repository:**

   ```bash
   git clone <your-repo-url>
   cd log-ingestion-service-backup
   ```

2. **Start the services:**

   ```bash
   docker compose up -d
   ```

3. **Test the API:**
   ```bash
   curl -X POST http://localhost:8080/logs \
     -H "Content-Type: application/json" \
     -d '{"logs":[{"timestamp":"2026-08-17T12:00:00Z","level":"info","service":"test","message":"Hello world"}]}'
   ```

---

## 📡 API Endpoints

| Method | Endpoint          | Description                                     |
| ------ | ----------------- | ----------------------------------------------- |
| `POST` | `/logs`           | Ingest batch of logs (supports up to 1000 logs) |
| `GET`  | `/logs`           | Query logs with filters & cursor pagination     |
| `GET`  | `/logs/search`    | Full-text search on log messages                |
| `GET`  | `/logs/aggregate` | Time-bucket aggregation with filters            |

---

## 📊 Performance Benchmarks

| Metric                      | Value                   |
| --------------------------- | ----------------------- |
| **Ingestion Rate**          | ~6,460 Requests/sec     |
| **Batch Insert (100 logs)** | ~85ms                   |
| **Query (with filters)**    | ~22ms (80x improvement) |
| **Full-Text Search**        | ~113-243ms              |
| **Aggregation**             | ~80-100ms               |

### Optimizations Applied:

- ✅ **Daily Partitioning** for automatic partition pruning
- ✅ **Compound Indexes** on `(service, level, timestamp)`
- ✅ **GIN Indexes** for Full-Text Search on `message`
- ✅ **JSONB Indexes** for `attributes` filtering
- ✅ **UNNEST Batch Insert** for high-throughput ingestion
- ✅ **Cursor-based Pagination** for deterministic results

---

## 🔧 Environment Variables

| Variable      | Description       | Default        |
| ------------- | ----------------- | -------------- |
| `PORT`        | Server port       | `8080`         |
| `DB_HOST`     | PostgreSQL host   | `localhost`    |
| `DB_PORT`     | PostgreSQL port   | `5432`         |
| `DB_USER`     | Database username | `log_user`     |
| `DB_PASSWORD` | Database password | `log_password` |
| `DB_NAME`     | Database name     | `log_db`       |

---

## 🏗️ Architecture & Database Design

The underlying PostgreSQL database leverages **daily partitioning** on the `timestamp` column to handle high write volumes and achieve automatic **Partition Pruning**. This design ensures:

- **High Write Throughput:** Daily partitions prevent table bloat and maintain insert performance.
- **Efficient Querying:** Partition pruning reduces scan scope for time-range queries.
- **Automated Retention:** Partitions can be dropped or archived easily.

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add some amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

---
