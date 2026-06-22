const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  const { page = 1, pageSize = 10, type, category, status, keyword = '' } = req.query;
  const offset = (page - 1) * pageSize;
  
  let whereClause = 'WHERE 1=1';
  let params = [];
  
  if (type) {
    whereClause += ' AND p.type = ?';
    params.push(type);
  }
  
  if (category) {
    whereClause += ' AND p.category = ?';
    params.push(category);
  }
  
  if (status) {
    whereClause += ' AND p.status = ?';
    params.push(status);
  }
  
  if (keyword) {
    whereClause += ' AND (p.name LIKE ? OR p.description LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  
  const total = db.prepare(`SELECT COUNT(*) as count FROM products p ${whereClause}`).get(...params).count;
  
  const products = db.prepare(`
    SELECT p.*
    FROM products p
    ${whereClause}
    ORDER BY p.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(pageSize), offset);
  
  res.json({
    list: products,
    total,
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  });
});

router.get('/all/list', (req, res) => {
  const products = db.prepare(`
    SELECT id, name, type, category, price, specification, stock, status 
    FROM products 
    WHERE status = 'on_sale'
    ORDER BY type, price
  `).all();
  res.json(products);
});

router.get('/:id', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) {
    return res.status(404).json({ error: '产品不存在' });
  }
  
  const batchRelations = db.prepare(`
    SELECT pb.*, b.batch_code, b.honey_type, b.plant_source, b.remaining_weight, b.unit
    FROM product_batches pb
    LEFT JOIN harvest_batches b ON pb.batch_id = b.id
    WHERE pb.product_id = ?
  `).all(req.params.id);
  
  product.batches = batchRelations;
  res.json(product);
});

router.post('/', (req, res) => {
  const {
    name, type, category, price, original_price, image,
    description, specification, net_content, unit, stock, status
  } = req.body;
  
  if (!name || !type || !price) {
    return res.status(400).json({ error: '产品名称、类型和价格不能为空' });
  }
  
  const stmt = db.prepare(`
    INSERT INTO products 
    (name, type, category, price, original_price, image, description, 
     specification, net_content, unit, stock, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const result = stmt.run(
    name, type, category || null, price,
    original_price || null, image || null, description || null,
    specification || null, net_content || null, unit || 'g',
    stock || 0, status || 'on_sale'
  );
  
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(product);
});

router.put('/:id', (req, res) => {
  const {
    name, type, category, price, original_price, image,
    description, specification, net_content, unit, stock, status
  } = req.body;
  
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) {
    return res.status(404).json({ error: '产品不存在' });
  }
  
  const stmt = db.prepare(`
    UPDATE products SET 
      name = COALESCE(?, name),
      type = COALESCE(?, type),
      category = COALESCE(?, category),
      price = COALESCE(?, price),
      original_price = COALESCE(?, original_price),
      image = COALESCE(?, image),
      description = COALESCE(?, description),
      specification = COALESCE(?, specification),
      net_content = COALESCE(?, net_content),
      unit = COALESCE(?, unit),
      stock = COALESCE(?, stock),
      status = COALESCE(?, status),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);
  
  stmt.run(
    name, type, category, price, original_price, image,
    description, specification, net_content, unit, stock, status,
    req.params.id
  );
  
  const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) {
    return res.status(404).json({ error: '产品不存在' });
  }
  
  db.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

router.post('/:id/add-batch', (req, res) => {
  const { batch_id, quantity } = req.body;
  
  if (!batch_id || !quantity || quantity <= 0) {
    return res.status(400).json({ error: '批次和数量不能为空' });
  }
  
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) {
    return res.status(404).json({ error: '产品不存在' });
  }
  
  const batch = db.prepare('SELECT * FROM harvest_batches WHERE id = ?').get(batch_id);
  if (!batch) {
    return res.status(404).json({ error: '批次不存在' });
  }
  
  const addBatchRelation = db.transaction(() => {
    db.prepare(`
      INSERT INTO product_batches (product_id, batch_id, quantity)
      VALUES (?, ?, ?)
    `).run(req.params.id, batch_id, quantity);
    
    const totalStock = db.prepare(`
      SELECT SUM(quantity) as total FROM product_batches WHERE product_id = ?
    `).get(req.params.id).total || 0;
    
    db.prepare('UPDATE products SET stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(totalStock, req.params.id);
  });
  
  try {
    addBatchRelation();
    res.json({ message: '批次关联成功' });
  } catch (err) {
    res.status(500).json({ error: '关联失败', message: err.message });
  }
});

module.exports = router;
