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

CREATE INDEX IF NOT EXISTS idx_logs_cursor_pagination 
ON logs (timestamp DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_logs_ts_service_level 
ON logs (timestamp DESC, service, level);

CREATE INDEX IF NOT EXISTS idx_logs_attributes_gin 
ON logs USING gin (attributes jsonb_path_ops);

CREATE INDEX IF NOT EXISTS idx_logs_message_trgm 
ON logs USING gin (message gin_trgm_ops);