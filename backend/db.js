const mysql = require("mysql2/promise");
require("dotenv").config();

// Create connection pool
const db = mysql.createPool({
  host: process.env.DB_HOST,        // RDS endpoint
  user: process.env.DB_USER,        // admin
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,    // avatar_db
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

// Optional: test connection on startup
async function initDB() {
  try {
    const conn = await db.getConnection();
    console.log("Connected to RDS");

    // Create users table if not exists
    await conn.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100),
        email VARCHAR(100) UNIQUE,
        password VARCHAR(255),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log("Users table ready");

    conn.release();
  } catch (err) {
    console.error("DB ERROR:", err.message);
  }
}

module.exports = {
  db,
  initDB
};