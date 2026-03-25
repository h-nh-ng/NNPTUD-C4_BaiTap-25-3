var express = require('express');
var router = express.Router();
const sql = require('mssql');

// Lấy danh sách inventory kèm theo thông tin product cơ bản
router.get('/', async function (req, res, next) {
    try {
        let request = new sql.Request();
        let result = await request.query(`
            SELECT i.id, i.product_id, i.stock, i.reserved, i.soldCount,
                   p.title as product_title, p.price as product_price, p.slug as product_slug
            FROM Inventories i
            LEFT JOIN Products p ON i.product_id = p.id
        `);
        // Chuyển format một chút cho giống MongoDB populate Object
        let formattedResult = result.recordset.map(row => ({
            id: row.id,
            stock: row.stock,
            reserved: row.reserved,
            soldCount: row.soldCount,
            product: {
                id: row.product_id,
                title: row.product_title,
                price: row.product_price,
                slug: row.product_slug
            }
        }));
        res.send(formattedResult);
    } catch (error) {
        res.status(500).send({ message: "Error fetching inventory", error });
    }
});

// Lấy inventory bằng ID (Của bảng Inventories)
router.get('/:id', async function (req, res, next) {
    try {
        let request = new sql.Request();
        request.input('id', sql.Int, parseInt(req.params.id));
        let result = await request.query(`
            SELECT i.id, i.product_id, i.stock, i.reserved, i.soldCount,
                   p.title as product_title, p.price as product_price, p.slug as product_slug
            FROM Inventories i
            LEFT JOIN Products p ON i.product_id = p.id
            WHERE i.id = @id
        `);
        
        if (result.recordset.length === 0) {
            return res.status(404).send({ message: "Inventory not found" });
        }
        
        let row = result.recordset[0];
        let formattedResult = {
            id: row.id,
            stock: row.stock,
            reserved: row.reserved,
            soldCount: row.soldCount,
            product: {
                id: row.product_id,
                title: row.product_title,
                price: row.product_price,
                slug: row.product_slug
            }
        };
        res.send(formattedResult);
    } catch (error) {
        res.status(500).send({ message: "Error fetching inventory by ID", error });
    }
});

// Add_stock ({product, quantity} - POST tăng stock tương ứng với quantity)
// Ở đây product chính là product_id (INT)
router.post('/add_stock', async function (req, res, next) {
    try {
        let { product, quantity } = req.body;
        if (!product || quantity == null || isNaN(quantity) || quantity <= 0) {
            return res.status(400).send({ message: "Invalid product ID or quantity" });
        }
        
        let request = new sql.Request();
        request.input('pid', sql.Int, parseInt(product));
        request.input('qty', sql.Int, parseInt(quantity));
        
        let updateResult = await request.query(`
            UPDATE Inventories 
            SET stock = stock + @qty 
            OUTPUT INSERTED.*
            WHERE product_id = @pid
        `);
        
        if (updateResult.recordset.length === 0) {
            return res.status(404).send({ message: "Inventory for product not found" });
        }
        res.send(updateResult.recordset[0]);
    } catch (error) {
        console.error(error);
        res.status(500).send({ message: "Error adding stock", error });
    }
});

// Remove_stock ({product, quantity} - POST giảm stock tương ứng với quantity)
router.post('/remove_stock', async function (req, res, next) {
    try {
        let { product, quantity } = req.body;
        if (!product || quantity == null || isNaN(quantity) || quantity <= 0) {
            return res.status(400).send({ message: "Invalid product or quantity" });
        }
        
        let request = new sql.Request();
        request.input('pid', sql.Int, parseInt(product));
        request.input('qty', sql.Int, parseInt(quantity));
        
        let checkResult = await request.query('SELECT stock FROM Inventories WHERE product_id = @pid');
        if (checkResult.recordset.length === 0) {
            return res.status(404).send({ message: "Inventory for product not found" });
        }
        
        if (checkResult.recordset[0].stock < quantity) {
            return res.status(400).send({ message: "Not enough stock to remove" });
        }
        
        let updateResult = await request.query(`
            UPDATE Inventories 
            SET stock = stock - @qty 
            OUTPUT INSERTED.*
            WHERE product_id = @pid
        `);
        res.send(updateResult.recordset[0]);
    } catch (error) {
        console.error(error);
        res.status(500).send({ message: "Error removing stock", error });
    }
});

// reservation : post ({product, quantity} - POST giảm stock và tăng reserved tương ứng với quantity)
router.post('/reservation', async function (req, res, next) {
    try {
        let { product, quantity } = req.body;
        if (!product || quantity == null || isNaN(quantity) || quantity <= 0) {
            return res.status(400).send({ message: "Invalid product or quantity" });
        }
        
        let request = new sql.Request();
        request.input('pid', sql.Int, parseInt(product));
        request.input('qty', sql.Int, parseInt(quantity));

        let checkResult = await request.query('SELECT stock FROM Inventories WHERE product_id = @pid');
        if (checkResult.recordset.length === 0) {
            return res.status(404).send({ message: "Inventory for product not found" });
        }
        if (checkResult.recordset[0].stock < quantity) {
            return res.status(400).send({ message: "Not enough stock to reserve" });
        }
        
        let updateResult = await request.query(`
            UPDATE Inventories 
            SET stock = stock - @qty, reserved = reserved + @qty 
            OUTPUT INSERTED.*
            WHERE product_id = @pid
        `);
        res.send(updateResult.recordset[0]);
    } catch (error) {
        console.error(error);
        res.status(500).send({ message: "Error making reservation", error });
    }
});

// sold : post ({product, quantity} - POST giảm reservation và tăng soldCount tương ứng với quantity)
router.post('/sold', async function (req, res, next) {
    try {
        let { product, quantity } = req.body;
        if (!product || quantity == null || isNaN(quantity) || quantity <= 0) {
            return res.status(400).send({ message: "Invalid product or quantity" });
        }
        
        let request = new sql.Request();
        request.input('pid', sql.Int, parseInt(product));
        request.input('qty', sql.Int, parseInt(quantity));

        let checkResult = await request.query('SELECT reserved FROM Inventories WHERE product_id = @pid');
        if (checkResult.recordset.length === 0) {
            return res.status(404).send({ message: "Inventory for product not found" });
        }
        if (checkResult.recordset[0].reserved < quantity) {
            return res.status(400).send({ message: "Not enough reserved items to mark as sold" });
        }
        
        let updateResult = await request.query(`
            UPDATE Inventories 
            SET reserved = reserved - @qty, soldCount = soldCount + @qty 
            OUTPUT INSERTED.*
            WHERE product_id = @pid
        `);
        res.send(updateResult.recordset[0]);
    } catch (error) {
        console.error(error);
        res.status(500).send({ message: "Error processing sale", error });
    }
});

module.exports = router;
