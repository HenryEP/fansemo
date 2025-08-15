const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_DATABASE,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

// Set the timezone for all new connections
pool.on('connect', (client) => {
  client.query(`SET TIME ZONE 'Asia/Jakarta'`);
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool,
};
