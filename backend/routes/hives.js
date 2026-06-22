const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  const { page = 1, pageSize = 10, farm_id, status, keyword = '' } = req.query;
  const offset = (page - 1) * pageSize;
  
  let whereClause = 'WHERE 1=1';
  let params = [];
  
  if (farm_id) {
    whereClause += ' AND h.farm_id = ?';
    params.push(farm_id);
  }
  
  if (status) {
    whereClause += ' AND h.status = ?';
    params.push(status);
  }
  
  if (keyword) {
    whereClause += ' AND (h.hive_code LIKE ? OR h.bee_species LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  
  const total = db.prepare(`SELECT COUNT(*) as count FROM hives h ${whereClause}`).get(...params).count;
  
  const hives = db.prepare(`
    SELECT h.*, f.name as farm_name, f.location as farm_location
    FROM hives h
    LEFT JOIN farms f ON h.farm_id = f.id
    ${whereClause}
    ORDER BY h.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(pageSize), offset);
  
  res.json({
    list: hives,
    total,
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  });
});

router.get('/:id', (req, res) => {
  const hive = db.prepare(`
    SELECT h.*, f.name as farm_name, f.location as farm_location
    FROM hives h
    LEFT JOIN farms f ON h.farm_id = f.id
    WHERE h.id = ?
  `).get(req.params.id);
  
  if (!hive) {
    return res.status(404).json({ error: '蜂箱不存在' });
  }
  
  const healthChecks = db.prepare(`
    SELECT * FROM health_checks 
    WHERE hive_id = ? 
    ORDER BY check_date DESC
    LIMIT 10
  `).all(req.params.id);
  
  hive.health_checks = healthChecks;
  res.json(hive);
});

router.post('/', (req, res) => {
  const { farm_id, hive_code, bee_species, install_date, status, queen_age, notes } = req.body;
  
  if (!farm_id || !hive_code || !bee_species) {
    return res.status(400).json({ error: '蜂场、蜂箱编号和蜂种不能为空' });
  }
  
  const existing = db.prepare('SELECT id FROM hives WHERE hive_code = ?').get(hive_code);
  if (existing) {
    return res.status(400).json({ error: '蜂箱编号已存在' });
  }
  
  const stmt = db.prepare(`
    INSERT INTO hives (farm_id, hive_code, bee_species, install_date, status, queen_age, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  
  const result = stmt.run(farm_id, hive_code, bee_species, install_date || null, status || 'active', queen_age || null, notes || null);
  
  const hive = db.prepare('SELECT * FROM hives WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(hive);
});

router.put('/:id', (req, res) => {
  const { farm_id, hive_code, bee_species, install_date, status, queen_age, notes } = req.body;
  
  const hive = db.prepare('SELECT * FROM hives WHERE id = ?').get(req.params.id);
  if (!hive) {
    return res.status(404).json({ error: '蜂箱不存在' });
  }
  
  if (hive_code && hive_code !== hive.hive_code) {
    const existing = db.prepare('SELECT id FROM hives WHERE hive_code = ? AND id != ?').get(hive_code, req.params.id);
    if (existing) {
      return res.status(400).json({ error: '蜂箱编号已存在' });
    }
  }
  
  const stmt = db.prepare(`
    UPDATE hives SET 
      farm_id = COALESCE(?, farm_id),
      hive_code = COALESCE(?, hive_code),
      bee_species = COALESCE(?, bee_species),
      install_date = COALESCE(?, install_date),
      status = COALESCE(?, status),
      queen_age = COALESCE(?, queen_age),
      notes = COALESCE(?, notes),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);
  
  stmt.run(farm_id, hive_code, bee_species, install_date, status, queen_age, notes, req.params.id);
  
  const updated = db.prepare('SELECT * FROM hives WHERE id = ?').get(req.params.id);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const hive = db.prepare('SELECT * FROM hives WHERE id = ?').get(req.params.id);
  if (!hive) {
    return res.status(404).json({ error: '蜂箱不存在' });
  }
  
  db.prepare('DELETE FROM hives WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

router.get('/farm/:farmId/list', (req, res) => {
  const hives = db.prepare('SELECT id, hive_code, bee_species, status FROM hives WHERE farm_id = ? AND status = "active" ORDER BY hive_code').all(req.params.farmId);
  res.json(hives);
});

module.exports = router;
