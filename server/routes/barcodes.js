const express = require('express');
const router = express.Router();
const db = require('../db');
const { authorize } = require('../middleware/auth');

// @route   POST api/barcodes/scan
// @desc    Handle a barcode scan and update product status
// @access  Private (requires authentication)
router.post('/scan', authorize(), async (req, res) => {
  const { barcode_hash } = req.body;
  const { id: user_id } = req.user;

  if (!barcode_hash) {
    return res.status(400).json({ msg: 'Please provide a barcode_hash' });
  }

  const client = await db.pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Find the barcode and associated product
    const barcodeQuery = `
      SELECT b.type, p.*
      FROM barcodes b
      JOIN products p ON b.product_id = p.product_id
      WHERE b.barcode_hash = $1;
    `;
    const { rows: barcodeRows } = await client.query(barcodeQuery, [barcode_hash]);

    if (barcodeRows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ msg: 'Barcode not found' });
    }

    const { type: barcode_type, ...product } = barcodeRows[0];
    let new_status = '';
    let log_action = '';
    let log_details = '';

    // 2. Determine action based on barcode type and update product status
    switch (barcode_type) {
      case 'distribution':
        if (product.status !== 'In Stock' && product.status !== 'Returned') {
          await client.query('ROLLBACK');
          return res.status(400).json({ msg: `Product is already ${product.status}. Cannot mark as Distributed.` });
        }
        new_status = 'Distributed';
        log_action = 'DISTRIBUTED';
        log_details = `Product ${product.product_name} (${product.unique_id}) marked as Distributed.`;
        break;
      case 'return':
        if (product.status !== 'Distributed') {
            await client.query('ROLLBACK');
            return res.status(400).json({ msg: `Product must be 'Distributed' to be returned. Current status: ${product.status}` });
        }
        new_status = 'Returned';
        log_action = 'RETURNED';
        log_details = `Product ${product.product_name} (${product.unique_id}) marked as Returned.`;
        break;
      case 'waste':
        if (product.status === 'Wasted') {
            await client.query('ROLLBACK');
            return res.status(400).json({ msg: 'Product already marked as Wasted.' });
        }
        new_status = 'Wasted';
        log_action = 'WASTED';
        const { note } = req.body; // e.g., 'expired' or 'damaged'
        log_details = `Product ${product.product_name} (${product.unique_id}) marked as Wasted. Note: ${note || 'No note provided'}`;
        break;
      case 'production':
        // This barcode is for info only, no status change on scan.
        await client.query('COMMIT');
        return res.json({ msg: 'Production barcode scanned. No status change.', product });
      default:
        await client.query('ROLLBACK');
        return res.status(400).json({ msg: 'Invalid barcode type' });
    }

    // 3. Update product status
    const updateQuery = 'UPDATE products SET status = $1 WHERE product_id = $2 RETURNING *;';
    const { rows: updatedProductRows } = await client.query(updateQuery, [new_status, product.product_id]);

    // 4. Log the activity
    const logQuery = `
      INSERT INTO activity_logs (product_id, user_id, action, details)
      VALUES ($1, $2, $3, $4);
    `;
    await client.query(logQuery, [product.product_id, user_id, log_action, log_details]);

    await client.query('COMMIT');
    res.json({ msg: `Product status updated to ${new_status}`, product: updatedProductRows[0] });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err.message);
    res.status(500).send('Server error');
  } finally {
    client.release();
  }
});

module.exports = router;
