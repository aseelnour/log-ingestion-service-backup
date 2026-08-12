import pg from "pg";
import dotenv from "dotenv";
dotenv.config();
const { Pool } = pg;
export const pool = new Pool(process.env.DATABASE_URL
    ? { connectionString: process.env.DATABASE_URL }
    : {
        host: process.env.DB_HOST || "localhost",
        port: Number(process.env.DB_PORT) || 5433,
        user: process.env.DB_USER || "log_user",
        password: process.env.DB_PASSWORD || "log_password",
        database: process.env.DB_NAME || "log_db",
        connectionTimeoutMillis: 5000,
    });
pool.on("error", (err) => {
    console.error("Unexpected error on idle DB client", err);
});
export default pool;
//# sourceMappingURL=index.js.map