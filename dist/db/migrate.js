import pool from "./index.js";
export async function runMigrations() {
    const client = await pool.connect();
    try {
        await client.query(`
      CREATE EXTENSION IF NOT EXISTS pg_trgm;

      CREATE TABLE IF NOT EXISTS logs (
        id BIGSERIAL,
        timestamp TIMESTAMPTZ NOT NULL,
        level VARCHAR(10) NOT NULL,
        service VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        attributes JSONB DEFAULT '{}'::jsonb,
        PRIMARY KEY (timestamp, id)
      ) PARTITION BY RANGE (timestamp);

      CREATE TABLE IF NOT EXISTS logs_default PARTITION OF logs DEFAULT;

      -- Index لدعم Cursor Pagination والترتيب
      CREATE INDEX IF NOT EXISTS idx_logs_cursor_pagination 
      ON logs (timestamp DESC, id DESC);

      -- Index لتسريع الفلترة حسب الـ Service والـ Level
      CREATE INDEX IF NOT EXISTS idx_logs_ts_service_level 
      ON logs (timestamp DESC, service, level);

      -- GIN Index لتسريع الفلترة والبحث داخل الـ JSONB Attributes
      CREATE INDEX IF NOT EXISTS idx_logs_attributes_gin 
      ON logs USING gin (attributes jsonb_path_ops);

      -- GIN Index لتسريع البحث النصي في الـ Message بـ ILIKE
      CREATE INDEX IF NOT EXISTS idx_logs_message_trgm 
      ON logs USING gin (message gin_trgm_ops);
    `);
        console.log(" Migrations completed successfully.");
    }
    catch (error) {
        console.error(" Migration failed:");
        if (error instanceof Error) {
            console.error("Message:", error.message);
            console.error("Stack:", error.stack);
        }
        else {
            console.error("Unknown error:", error);
        }
        throw error;
    }
    finally {
        client.release();
    }
}
//# sourceMappingURL=migrate.js.map