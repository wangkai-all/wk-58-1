const express = require('express');
const router = express.Router();
const db = require('../database');
const { v4: uuidv4 } = require('uuid');

function generateBatchCode() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `HB${year}${month}${day}${random}`;
}

router.get('/', (req, res) => {
  const { page = 1, pageSize = 10, farm_id, status, honey_type, keyword = '' } = req.query;
  const offset = (page - 1) * pageSize;
  
  let whereClause = 'WHERE 1=1';
  let params = [];
  
  if (farm_id) {
    whereClause += ' AND b.farm_id = ?';
    params.push(farm_id);
  }
  
  if (status) {
    whereClause += ' AND b.status = ?';
    params.push(status);
  }
  
  if (honey_type) {
    whereClause += ' AND b.honey_type = ?';
    params.push(honey_type);
  }
  
  if (keyword) {
    whereClause += ' AND (b.batch_code LIKE ? OR b.plant_source LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  
  const total = db.prepare(`SELECT COUNT(*) as count FROM harvest_batches b ${whereClause}`).get(...params).count;
  
  const batches = db.prepare(`
    SELECT b.*, f.name as farm_name, f.location as farm_location,
      qt.result as quality_result, qt.moisture_content, qt.hmf
    FROM harvest_batches b
    LEFT JOIN farms f ON b.farm_id = f.id
    LEFT JOIN quality_tests qt ON b.id = qt.batch_id
    ${whereClause}
    ORDER BY b.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(pageSize), offset);
  
  res.json({
    list: batches,
    total,
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  });
});

router.get('/all/list', (req, res) => {
  const batches = db.prepare(`
    SELECT id, batch_code, honey_type, plant_source, remaining_weight, unit, status 
    FROM harvest_batches 
    WHERE status = 'qualified'
    ORDER BY batch_code DESC
  `).all();
  res.json(batches);
});

router.get('/:id', (req, res) => {
  const batch = db.prepare(`
    SELECT b.*, f.name as farm_name, f.location as farm_location,
      qt.result as quality_result, qt.test_date as quality_test_date,
      qt.moisture_content, qt.hmf, qt.diastase_activity, qt.ph_value,
      qt.conductivity, qt.color, qt.total_acid, qt.sucrose,
      qt.reducing_sugar, qt.proline, qt.water_insoluble_matter, qt.ash_content,
      qt.tested_by, qt.test_standard, qt.notes as quality_notes
    FROM harvest_batches b
    LEFT JOIN farms f ON b.farm_id = f.id
    LEFT JOIN quality_tests qt ON b.id = qt.batch_id
    WHERE b.id = ?
  `).get(req.params.id);
  
  if (!batch) {
    return res.status(404).json({ error: '批次不存在' });
  }
  
  const hives = db.prepare(`
    SELECT h.id, h.hive_code, h.bee_species, h.status
    FROM batch_hives bh
    LEFT JOIN hives h ON bh.hive_id = h.id
    WHERE bh.batch_id = ?
    ORDER BY h.hive_code
  `).all(req.params.id);
  
  batch.hives = hives;
  
  const inventoryLogs = db.prepare(`
    SELECT * FROM inventory_logs 
    WHERE batch_id = ? 
    ORDER BY created_at DESC
    LIMIT 20
  `).all(req.params.id);
  
  batch.inventory_logs = inventoryLogs;
  
  const traceCodes = db.prepare(`
    SELECT id, code, product_name, specification, production_date, status, scan_count
    FROM trace_codes
    WHERE batch_id = ?
    ORDER BY created_at DESC
    LIMIT 20
  `).all(req.params.id);
  
  batch.trace_codes = traceCodes;
  
  res.json(batch);
});

router.post('/', (req, res) => {
  const {
    farm_id, harvest_date, honey_type, plant_source, total_weight,
    unit, beekeeper, harvest_method, temperature, humidity, notes, hive_ids
  } = req.body;
  
  if (!farm_id || !harvest_date || !honey_type || !total_weight) {
    return res.status(400).json({ error: '蜂场、采蜜日期、蜂蜜类型和总产量不能为空' });
  }
  
  const farm = db.prepare('SELECT id FROM farms WHERE id = ?').get(farm_id);
  if (!farm) {
    return res.status(404).json({ error: '蜂场不存在' });
  }
  
  const batch_code = generateBatchCode();
  
  const createBatch = db.transaction(() => {
    const stmt = db.prepare(`
      INSERT INTO harvest_batches 
      (batch_code, farm_id, harvest_date, honey_type, plant_source, 
       total_weight, remaining_weight, unit, beekeeper, harvest_method,
       temperature, humidity, status, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
    `);
    
    const result = stmt.run(
      batch_code, farm_id, harvest_date, honey_type, plant_source || null,
      total_weight, total_weight, unit || 'kg', beekeeper || null,
      harvest_method || null, temperature || null, humidity || null, notes || null
    );
    
    const batchId = result.lastInsertRowid;
    
    if (hive_ids && hive_ids.length > 0) {
      const insertBatchHive = db.prepare('INSERT OR IGNORE INTO batch_hives (batch_id, hive_id) VALUES (?, ?)');
      hive_ids.forEach(hiveId => {
        insertBatchHive.run(batchId, hiveId);
      });
    }
    
    const logStmt = db.prepare(`
      INSERT INTO inventory_logs (batch_id, change_type, change_weight, remaining_weight, remark)
      VALUES (?, 'harvest', ?, ?, '采蜜入库')
    `);
    logStmt.run(batchId, total_weight, total_weight);
    
    return batchId;
  });
  
  try {
    const batchId = createBatch();
    const batch = db.prepare('SELECT * FROM harvest_batches WHERE id = ?').get(batchId);
    res.status(201).json(batch);
  } catch (err) {
    res.status(500).json({ error: '创建批次失败', message: err.message });
  }
});

router.put('/:id', (req, res) => {
  const {
    harvest_date, honey_type, plant_source, total_weight,
    unit, beekeeper, harvest_method, temperature, humidity, status, notes, hive_ids
  } = req.body;
  
  const batch = db.prepare('SELECT * FROM harvest_batches WHERE id = ?').get(req.params.id);
  if (!batch) {
    return res.status(404).json({ error: '批次不存在' });
  }
  
  const updateBatch = db.transaction(() => {
    const stmt = db.prepare(`
      UPDATE harvest_batches SET 
        harvest_date = COALESCE(?, harvest_date),
        honey_type = COALESCE(?, honey_type),
        plant_source = COALESCE(?, plant_source),
        total_weight = COALESCE(?, total_weight),
        unit = COALESCE(?, unit),
        beekeeper = COALESCE(?, beekeeper),
        harvest_method = COALESCE(?, harvest_method),
        temperature = COALESCE(?, temperature),
        humidity = COALESCE(?, humidity),
        status = COALESCE(?, status),
        notes = COALESCE(?, notes),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `);
    
    stmt.run(
      harvest_date, honey_type, plant_source, total_weight,
      unit, beekeeper, harvest_method, temperature, humidity, status, notes,
      req.params.id
    );
    
    if (hive_ids !== undefined) {
      db.prepare('DELETE FROM batch_hives WHERE batch_id = ?').run(req.params.id);
      const insertBatchHive = db.prepare('INSERT OR IGNORE INTO batch_hives (batch_id, hive_id) VALUES (?, ?)');
      hive_ids.forEach(hiveId => {
        insertBatchHive.run(req.params.id, hiveId);
      });
    }
  });
  
  try {
    updateBatch();
    const updated = db.prepare('SELECT * FROM harvest_batches WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: '更新批次失败', message: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const batch = db.prepare('SELECT * FROM harvest_batches WHERE id = ?').get(req.params.id);
  if (!batch) {
    return res.status(404).json({ error: '批次不存在' });
  }
  
  db.prepare('DELETE FROM harvest_batches WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

router.post('/:id/deduct-stock', (req, res) => {
  const { weight, order_id, order_item_id, remark } = req.body;
  
  if (!weight || weight <= 0) {
    return res.status(400).json({ error: '扣减重量必须大于0' });
  }
  
  const batch = db.prepare('SELECT * FROM harvest_batches WHERE id = ?').get(req.params.id);
  if (!batch) {
    return res.status(404).json({ error: '批次不存在' });
  }
  
  if (batch.remaining_weight < weight) {
    return res.status(400).json({ error: `库存不足，当前剩余 ${batch.remaining_weight}${batch.unit}` });
  }
  
  const deductStock = db.transaction(() => {
    const newRemaining = parseFloat((batch.remaining_weight - weight).toFixed(2));
    
    db.prepare(`
      UPDATE harvest_batches SET 
        remaining_weight = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(newRemaining, req.params.id);
    
    db.prepare(`
      INSERT INTO inventory_logs 
      (batch_id, change_type, change_weight, remaining_weight, order_id, order_item_id, remark)
      VALUES (?, 'out', ?, ?, ?, ?, ?)
    `).run(req.params.id, -weight, newRemaining, order_id || null, order_item_id || null, remark || '销售出库');
    
    return newRemaining;
  });
  
  try {
    const remaining = deductStock();
    res.json({ success: true, remaining_weight: remaining });
  } catch (err) {
    res.status(500).json({ error: '库存扣减失败', message: err.message });
  }
});

router.post('/:id/add-stock', (req, res) => {
  const { weight, remark } = req.body;
  
  if (!weight || weight <= 0) {
    return res.status(400).json({ error: '增加重量必须大于0' });
  }
  
  const batch = db.prepare('SELECT * FROM harvest_batches WHERE id = ?').get(req.params.id);
  if (!batch) {
    return res.status(404).json({ error: '批次不存在' });
  }
  
  const addStock = db.transaction(() => {
    const newTotal = parseFloat((batch.total_weight + weight).toFixed(2));
    const newRemaining = parseFloat((batch.remaining_weight + weight).toFixed(2));
    
    db.prepare(`
      UPDATE harvest_batches SET 
        total_weight = ?,
        remaining_weight = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(newTotal, newRemaining, req.params.id);
    
    db.prepare(`
      INSERT INTO inventory_logs 
      (batch_id, change_type, change_weight, remaining_weight, remark)
      VALUES (?, 'in', ?, ?, ?)
    `).run(req.params.id, weight, newRemaining, remark || '入库调整');
    
    return { total_weight: newTotal, remaining_weight: newRemaining };
  });
  
  try {
    const result = addStock();
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ error: '库存增加失败', message: err.message });
  }
});

router.get('/:id/inventory-logs', (req, res) => {
  const { page = 1, pageSize = 20 } = req.query;
  const offset = (page - 1) * pageSize;
  
  const total = db.prepare(`
    SELECT COUNT(*) as count FROM inventory_logs WHERE batch_id = ?
  `).get(req.params.id).count;
  
  const logs = db.prepare(`
    SELECT il.*, o.order_no
    FROM inventory_logs il
    LEFT JOIN orders o ON il.order_id = o.id
    WHERE il.batch_id = ?
    ORDER BY il.created_at DESC
    LIMIT ? OFFSET ?
  `).all(req.params.id, parseInt(pageSize), offset);
  
  res.json({
    list: logs,
    total,
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  });
});

module.exports = router;
