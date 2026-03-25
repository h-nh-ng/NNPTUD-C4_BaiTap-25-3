const sql = require('mssql');

const config = {
  user: 'Nhanchimto',
  password: '123456',
  server: 'localhost',
  database: 'NNPTUD-C4',
  port: 1433,
  options: {
    encrypt: false,
    trustServerCertificate: true
  }
};

async function checkTables() {
  try {
    let pool = await sql.connect(config);
    let result = await pool.request().query(`
      SELECT TABLE_NAME 
      FROM INFORMATION_SCHEMA.TABLES 
      WHERE TABLE_TYPE = 'BASE TABLE'
    `);
    console.log("Tables in database:", result.recordset);
    process.exit(0);
  } catch (err) {
    console.error("SQL Error:", err);
    process.exit(1);
  }
}

checkTables();
