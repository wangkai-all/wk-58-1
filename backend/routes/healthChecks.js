const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  const { page = 1, pageSize = 10, hive_id, start_date, end_date } = req.query;
  const offset = (page - 1) * pageSize;
  
  let whereClause = 'WHERE 1=1';
  let params = [];
  
  if (hive_id) {
    whereClause += ' AND hc.hive_id = ?';
    params.push(hive_id);
  }
  
  if (start_date) {
    whereClause += ' AND hc.check_date >= ?';
    params.push(start_date);
  }
  
  if (end_date) {
    whereClause += ' AND hc.check_date <= ?';
    params.push(end_date);
  }
  
  const total = db.prepare(`SELECT COUNT(*) as count FROM health_checks hc ${whereClause}`).get(...params).count;
  
  const checks = db.prepare(`
    SELECT hc.*, h.hive_code, h.bee_species, f.name as farm_name
    FROM health_checks hc
    LEFT JOIN hives h ON hc.hive_id = h.id
    LEFT JOIN farms f ON h.farm_id = f.id
    ${whereClause}
    ORDER BY hc.check_date DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(pageSize), offset);
  
  res.json({
    list: checks,
    total,
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  });
});

router.get('/:id', (req, res) => {
  const check = db.prepare(`
    SELECT hc.*, h.hive_code, h.bee_species, f.name as farm_name
    FROM health_checks hc
    LEFT JOIN hives h ON hc.hive_id = h.id
    LEFT JOIN farms f ON h.farm_id = f.id
    WHERE hc.id = ?
  `).get(req.params.id);
  
  if (!check) {
    return res.status(404).json({ error: '健康检查记录不存在' });
  }
  
  res.json(check);
});

router.post('/', (req, res) => {
  const {
    hive_id, check_date, bee_count, honey_stores, pollen_stores,
    brood_pattern, disease_detected, disease_type, treatment,
    overall_health, notes
  } = req.body;
  
  if (!hive_id || !check_date) {
    return res.status(400).json({ error: '蜂箱和检查日期不能为空' });
  }
  
  const hive = db.prepare('SELECT id FROM hives WHERE id = ?').get(hive_id);
  if (!hive) {
    return res.status(404).json({ error: '蜂箱不存在' });
  }
  
  const stmt = db.prepare(`
    INSERT INTO health_checks 
    (hive_id, check_date, bee_count, honey_stores, pollen_stores,
     brood_pattern, disease_detected, disease_type, treatment,
     overall_health, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const result = stmt.run(
    hive_id, check_date, bee_count || null, honey_stores || null,
    pollen_stores || null, brood_pattern || null,
    disease_detected ? 1 : 0, disease_type || null,
    treatment || null, overall_health || null, notes || null
  );
  
  const check = db.prepare('SELECT * FROM health_checks WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(check);
});

router.put('/:id', (req, res) => {
  const {
    check_date, bee_count, honey_stores, pollen_stores,
    brood_pattern, disease_detected, disease_type, treatment,
    overall_health, notes
  } = req.body;
  
  const check = db.prepare('SELECT * FROM health_checks WHERE id = ?').get(req.params.id);
  if (!check) {
    return res.status(404).json({ error: '健康检查记录不存在' });
  }
  
  const stmt = db.prepare(`
    UPDATE health_checks SET 
      check_date = COALESCE(?, check_date),
      bee_count = COALESCE(?, bee_count),
      honey_stores = COALESCE(?, honey_stores),
      pollen_stores = COALESCE(?, pollen_stores),
      brood_pattern = COALESCE(?, brood_pattern),
      disease_detected = COALESCE(?, disease_detected),
      disease_type = COALESCE(?, disease_type),
      treatment = COALESCE(?, treatment),
      overall_health = COALESCE(?, overall_health),
      notes = COALESCE(?, notes)
    WHERE id = ?
  `);
  
  stmt.run(
    check_date, bee_count, honey_stores, pollen_stores,
    brood_pattern, disease_detected ? 1 : 0, disease_type,
    treatment, overall_health, notes, req.params.id
  );
  
  const updated = db.prepare('SELECT * FROM health_checks WHERE id = ?').get(req.params.id);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const check = db.prepare('SELECT * FROM health_checks WHERE id = ?').get(req.params.id);
  if (!check) {
    return res.status(404).json({ error: '健康检查记录不存在' });
  }
  
  db.prepare('DELETE FROM health_checks WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

module.exports = router;
