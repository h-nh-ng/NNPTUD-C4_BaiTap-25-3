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

async function initDB() {
  try {
    let pool = await sql.connect(config);
    // Tạo bảng Products
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Products' and xtype='U')
      BEGIN
        CREATE TABLE Products (
            id INT IDENTITY(1,1) PRIMARY KEY,
            title NVARCHAR(255) NOT NULL,
            slug VARCHAR(255),
            price INT,
            description NVARCHAR(MAX),
            images NVARCHAR(MAX),
            category VARCHAR(255),
            isDeleted BIT DEFAULT 0 
        )
      END
    `);
    
    // Tạo bảng Inventories
    await pool.request().query(`
      IF NOT EXISTS (SELECT * FROM sysobjects WHERE name='Inventories' and xtype='U')
      BEGIN
        CREATE TABLE Inventories (
            id INT IDENTITY(1,1) PRIMARY KEY,
            product_id INT NOT NULL,
            stock INT DEFAULT 0,
            reserved INT DEFAULT 0,
            soldCount INT DEFAULT 0,
            FOREIGN KEY (product_id) REFERENCES Products(id) ON DELETE CASCADE
        )
      END
    `);
    
    console.log("Database tables Products & Inventories initialized.");
  } catch (err) {
    console.error("Database initialization error:", err);
  }
}

module.exports = initDB;
