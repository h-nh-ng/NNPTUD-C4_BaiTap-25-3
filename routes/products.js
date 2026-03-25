var express = require('express');
var router = express.Router();
const slugify = require('slugify');
const sql = require('mssql');

/* GET products listing. */
router.get('/', async function (req, res, next) {
  try {
    let queries = req.query;
    let titleQ = queries.title ? `%${queries.title}%` : "%%";
    let minPrice = queries.min ? parseInt(queries.min) : 0;
    let maxPrice = queries.max ? parseInt(queries.max) : 1000000000;

    let request = new sql.Request();
    request.input('titleQ', sql.NVarChar, titleQ);
    request.input('minP', sql.Int, minPrice);
    request.input('maxP', sql.Int, maxPrice);

    let result = await request.query(`
      SELECT * FROM Products 
      WHERE isDeleted = 0 
        AND title LIKE @titleQ 
        AND price >= @minP 
        AND price <= @maxP
    `);
    res.send(result.recordset);
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: "Error fetching products", error });
  }
});

///api/v1/products/id
router.get('/:id', async function (req, res, next) {
  try {
    let id = parseInt(req.params.id);
    let request = new sql.Request();
    request.input('id', sql.Int, id);

    let result = await request.query('SELECT * FROM Products WHERE id = @id');
    
    if (result.recordset.length === 0 || result.recordset[0].isDeleted) {
      res.status(404).send({ message: "ID NOT FOUND" });
    } else {
      res.send(result.recordset[0]);
    }
  } catch (error) {
    res.status(404).send({ message: "ID NOT FOUND" });
  }
});

router.post('/', async function (req, res, next) {
  try {
    let title = req.body.title || "";
    let slug = slugify(title, { replacement: '-', remove: undefined, lower: true });
    let price = parseInt(req.body.price) || 0;
    let description = req.body.description || "";
    let images = req.body.images ? JSON.stringify(req.body.images) : "[\"https://i.imgur.com/R3iobJA.jpeg\"]";
    let category = req.body.category || "";

    let request = new sql.Request();
    request.input('title', sql.NVarChar, title);
    request.input('slug', sql.VarChar, slug);
    request.input('price', sql.Int, price);
    request.input('description', sql.NVarChar, description);
    request.input('images', sql.NVarChar, images);
    request.input('category', sql.VarChar, category);

    // Bước 1: Tạo Product
    let productResult = await request.query(`
      INSERT INTO Products (title, slug, price, description, images, category, isDeleted) 
      OUTPUT INSERTED.* 
      VALUES (@title, @slug, @price, @description, @images, @category, 0)
    `);
    
    let newProduct = productResult.recordset[0];
    let newProductId = newProduct.id;

    // Bước 2: Tạo Inventory tương ứng
    let invRequest = new sql.Request();
    invRequest.input('pid', sql.Int, newProductId);
    await invRequest.query(`
      INSERT INTO Inventories (product_id, stock, reserved, soldCount) 
      VALUES (@pid, 0, 0, 0)
    `);

    res.send(newProduct);
  } catch (error) {
    console.error(error);
    res.status(500).send({ message: "Error saving product", error });
  }
});

router.put('/:id', async function (req, res, next) {
  try {
    let id = parseInt(req.params.id);
    let request = new sql.Request();
    request.input('id', sql.Int, id);

    let checkResult = await request.query('SELECT * FROM Products WHERE id = @id');
    if (checkResult.recordset.length === 0 || checkResult.recordset[0].isDeleted) {
      return res.status(404).send({ message: "ID NOT FOUND" });
    }

    let updates = [];
    if (req.body.title !== undefined) {
      request.input('title', sql.NVarChar, req.body.title);
      updates.push('title = @title');
    }
    if (req.body.price !== undefined) {
      request.input('price', sql.Int, req.body.price);
      updates.push('price = @price');
    }
    if (req.body.description !== undefined) {
      request.input('desc', sql.NVarChar, req.body.description);
      updates.push('description = @desc');
    }
    if (req.body.category !== undefined) {
      request.input('cat', sql.VarChar, req.body.category);
      updates.push('category = @cat');
    }

    if (updates.length > 0) {
      let queryStr = `UPDATE Products SET ${updates.join(', ')} OUTPUT INSERTED.* WHERE id = @id`;
      let updateResult = await request.query(queryStr);
      res.send(updateResult.recordset[0]);
    } else {
      res.send(checkResult.recordset[0]);
    }
  } catch (error) {
    console.error(error);
    res.status(500).send(error);
  }
});

router.delete('/:id', async function (req, res, next) {
  try {
    let id = parseInt(req.params.id);
    let request = new sql.Request();
    request.input('id', sql.Int, id);

    let checkResult = await request.query('SELECT * FROM Products WHERE id = @id');
    if (checkResult.recordset.length === 0 || checkResult.recordset[0].isDeleted) {
      return res.status(404).send({ message: "ID NOT FOUND" });
    }

    let delResult = await request.query('UPDATE Products SET isDeleted = 1 OUTPUT INSERTED.* WHERE id = @id');
    res.send(delResult.recordset[0]);
  } catch (error) {
    res.status(404).send({ message: "ID NOT FOUND" });
  }
});

module.exports = router;
