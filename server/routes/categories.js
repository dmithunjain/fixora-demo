const express = require('express');
const { all } = require('../db');

const router = express.Router();

router.get('/', (req, res) => {
  const rows = all(
    `SELECT c.*,
            (SELECT COUNT(*) FROM services s WHERE s.category_id = c.id AND s.approval_status = 'approved') AS service_count
     FROM categories c
     WHERE c.is_active = 1
     ORDER BY c.sort_order, c.name`
  );
  res.json({ categories: rows });
});

module.exports = router;