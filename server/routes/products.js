const express = require('express');
const router = express.Router();
const db = require('../db');
const crypto = require('crypto');
const { authorize } = require('../middleware/auth');

// Generate a unique ID for a product
const generateUniqueId = (productCode) => {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 7).toUpperCase();
  return `CUP-${productCode}-${timestamp}-${random}`;
};

// GET all products
router.get('/', async (req, res) => {
  try {
    const { rows } = await db.query('SELECT * FROM products');
    res.json(rows);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// POST a new product
router.post('/', authorize(['Admin', 'Production Staff']), async (req, res) => {
  const { product_code, product_name, variant, size, chiller_id } = req.body;
  const { id: user_id } = req.user; // Get user_id from token

  if (!product_code || !product_name || !variant || !size || !chiller_id) {
    return res.status(400).json({ msg: 'Please provide all required fields' });
  }

  const unique_id = generateUniqueId(product_code);
  const production_date = new Date();
  const expiry_date = new Date();
  expiry_date.setDate(production_date.getDate() + 3);

  const client = await db.pool.connect();

  try {
    await client.query('BEGIN');

    // Insert product
    const productQuery = `
      INSERT INTO products (unique_id, product_code, product_name, variant, size, production_date, expiry_date, chiller_id)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *;
    `;
    const productValues = [unique_id, product_code, product_name, variant, size, production_date, expiry_date, chiller_id];
    const { rows: productRows } = await client.query(productQuery, productValues);
    const newProduct = productRows[0];

    // Generate and insert barcodes
    const barcodeTypes = ['production', 'distribution', 'return', 'waste'];
    for (const type of barcodeTypes) {
      const barcode_hash = crypto.randomBytes(20).toString('hex');
      const barcodeQuery = `
        INSERT INTO barcodes (product_id, barcode_hash, type)
        VALUES ($1, $2, $3);
      `;
      await client.query(barcodeQuery, [newProduct.product_id, barcode_hash, type]);
    }

    // Log activity
    const logQuery = `
      INSERT INTO activity_logs (product_id, user_id, action, to_chiller_id, details)
      VALUES ($1, $2, 'PRODUCED', $3, $4);
    `;
    const logDetails = `Product ${newProduct.product_name} (${newProduct.unique_id}) produced.`;
    await client.query(logQuery, [newProduct.product_id, user_id, chiller_id, logDetails]);

    await client.query('COMMIT');

    res.status(201).json(newProduct);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err.message);
    res.status(500).send('Server error');
  } finally {
    client.release();
  }
});

// GET a single product by ID
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { rows } = await db.query('SELECT * FROM products WHERE product_id = $1', [id]);

    if (rows.length === 0) {
      return res.status(404).json({ msg: 'Product not found' });
    }

    res.json(rows[0]);
  } catch (err) {
    console.error(err.message);
    res.status(500).send('Server error');
  }
});

// PUT (update) a product's chiller location
router.put('/:id/move', authorize(['Admin', 'Chiller Staff']), async (req, res) => {
  const { id } = req.params;
  const { to_chiller_id } = req.body;
  const { id: user_id } = req.user;

  if (!to_chiller_id) {
    return res.status(400).json({ msg: 'Please provide to_chiller_id' });
  }

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');

    // Get current chiller
    const { rows: productRows } = await client.query('SELECT chiller_id, product_name, unique_id FROM products WHERE product_id = $1', [id]);
    if (productRows.length === 0) {
      return res.status(404).json({ msg: 'Product not found' });
    }
    const { chiller_id: from_chiller_id, product_name, unique_id } = productRows[0];

    // Update product's chiller
    const updateQuery = 'UPDATE products SET chiller_id = $1 WHERE product_id = $2 RETURNING *;';
    const { rows: updatedProductRows } = await client.query(updateQuery, [to_chiller_id, id]);

    // Log the move
    const logQuery = `
      INSERT INTO activity_logs (product_id, user_id, action, from_chiller_id, to_chiller_id, details)
      VALUES ($1, $2, 'MOVED', $3, $4, $5);
    `;
    const logDetails = `Product ${product_name} (${unique_id}) moved from chiller ${from_chiller_id} to ${to_chiller_id}.`;
    await client.query(logQuery, [id, user_id, from_chiller_id, to_chiller_id, logDetails]);

    await client.query('COMMIT');
    res.json(updatedProductRows[0]);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err.message);
    res.status(500).send('Server error');
  } finally {
    client.release();
  }
});

// DELETE a product
router.delete('/:id', authorize('Admin'), async (req, res) => {
  try {
    const { id } = req.params;
    const deleteQuery = 'DELETE FROM products WHERE product_id = $1 RETURNING *;';
    const { rows } = await db.query(deleteQuery, [id]);

    if (rows.length === 0) {
      return res.status(404).json({ msg: 'Product not found' });
    }

    res.json({ msg: 'Product deleted', product: rows[0] });
  } catch (err) {
    console.error(err.message);
    // Handle foreign key constraint errors, e.g., if logs reference this product
    if (err.code === '23503') {
      return res.status(400).json({ msg: 'Cannot delete product because it has associated logs. Consider marking as wasted instead.' });
    }
    res.status(500).send('Server error');
  }
});

module.exports = router;
