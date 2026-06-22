const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  const { page = 1, pageSize = 10, keyword = '' } = req.query;
  const offset = (page - 1) * pageSize;
  
  let whereClause = '';
  let params = [];
  
  if (keyword) {
    whereClause = 'WHERE name LIKE ? OR location LIKE ?';
    params = [`%${keyword}%`, `%${keyword}%`];
  }
  
  const total = db.prepare(`SELECT COUNT(*) as count FROM farms ${whereClause}`).get(...params).count;
  
  const farms = db.prepare(`
    SELECT f.*, 
      (SELECT COUNT(*) FROM hives WHERE farm_id = f.id) as hive_count,
      (SELECT COUNT(*) FROM hives WHERE farm_id = f.id AND status = 'active') as active_hive_count
    FROM farms f
    ${whereClause}
    ORDER BY f.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(pageSize), offset);
  
  res.json({
    list: farms,
    total,
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  });
});

router.get('/:id', (req, res) => {
  const farm = db.prepare('SELECT * FROM farms WHERE id = ?').get(req.params.id);
  if (!farm) {
    return res.status(404).json({ error: '蜂场不存在' });
  }
  const hives = db.prepare('SELECT * FROM hives WHERE farm_id = ? ORDER BY hive_code').all(req.params.id);
  farm.hives = hives;
  res.json(farm);
});

router.post('/', (req, res) => {
  const { name, location, area, manager, phone, description } = req.body;
  
  if (!name || !location) {
    return res.status(400).json({ error: '蜂场名称和位置不能为空' });
  }
  
  const stmt = db.prepare(`
    INSERT INTO farms (name, location, area, manager, phone, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  
  const result = stmt.run(name, location, area || null, manager || null, phone || null, description || null);
  
  const farm = db.prepare('SELECT * FROM farms WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(farm);
});

router.put('/:id', (req, res) => {
  const { name, location, area, manager, phone, description } = req.body;
  
  const farm = db.prepare('SELECT * FROM farms WHERE id = ?').get(req.params.id);
  if (!farm) {
    return res.status(404).json({ error: '蜂场不存在' });
  }
  
  const stmt = db.prepare(`
    UPDATE farms SET 
      name = COALESCE(?, name),
      location = COALESCE(?, location),
      area = COALESCE(?, area),
      manager = COALESCE(?, manager),
      phone = COALESCE(?, phone),
      description = COALESCE(?, description),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);
  
  stmt.run(name, location, area, manager, phone, description, req.params.id);
  
  const updated = db.prepare('SELECT * FROM farms WHERE id = ?').get(req.params.id);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const farm = db.prepare('SELECT * FROM farms WHERE id = ?').get(req.params.id);
  if (!farm) {
    return res.status(404).json({ error: '蜂场不存在' });
  }
  
  db.prepare('DELETE FROM farms WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

router.get('/all/list', (req, res) => {
  const farms = db.prepare('SELECT id, name, location FROM farms ORDER BY name').all();
  res.json(farms);
});

module.exports = router;
