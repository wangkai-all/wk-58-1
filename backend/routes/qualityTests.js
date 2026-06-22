const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  const { page = 1, pageSize = 10, batch_id, result, keyword = '' } = req.query;
  const offset = (page - 1) * pageSize;
  
  let whereClause = 'WHERE 1=1';
  let params = [];
  
  if (batch_id) {
    whereClause += ' AND qt.batch_id = ?';
    params.push(batch_id);
  }
  
  if (result) {
    whereClause += ' AND qt.result = ?';
    params.push(result);
  }
  
  if (keyword) {
    whereClause += ' AND (b.batch_code LIKE ? OR qt.tested_by LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  
  const total = db.prepare(`
    SELECT COUNT(*) as count FROM quality_tests qt
    LEFT JOIN harvest_batches b ON qt.batch_id = b.id
    ${whereClause}
  `).get(...params).count;
  
  const tests = db.prepare(`
    SELECT qt.*, b.batch_code, b.honey_type, b.plant_source, f.name as farm_name
    FROM quality_tests qt
    LEFT JOIN harvest_batches b ON qt.batch_id = b.id
    LEFT JOIN farms f ON b.farm_id = f.id
    ${whereClause}
    ORDER BY qt.test_date DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(pageSize), offset);
  
  res.json({
    list: tests,
    total,
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  });
});

router.get('/:id', (req, res) => {
  const test = db.prepare(`
    SELECT qt.*, b.batch_code, b.honey_type, b.plant_source, 
      b.total_weight, b.harvest_date, f.name as farm_name
    FROM quality_tests qt
    LEFT JOIN harvest_batches b ON qt.batch_id = b.id
    LEFT JOIN farms f ON b.farm_id = f.id
    WHERE qt.id = ?
  `).get(req.params.id);
  
  if (!test) {
    return res.status(404).json({ error: '质检记录不存在' });
  }
  
  res.json(test);
});

router.get('/batch/:batchId', (req, res) => {
  const test = db.prepare(`
    SELECT qt.*, b.batch_code, b.honey_type, b.plant_source
    FROM quality_tests qt
    LEFT JOIN harvest_batches b ON qt.batch_id = b.id
    WHERE qt.batch_id = ?
  `).get(req.params.batchId);
  
  if (!test) {
    return res.status(404).json({ error: '该批次暂无质检记录' });
  }
  
  res.json(test);
});

function evaluateQuality(data) {
  let passed = true;
  let issues = [];
  
  if (data.moisture_content !== null && data.moisture_content !== undefined) {
    if (data.moisture_content > 20) {
      passed = false;
      issues.push(`水分含量过高: ${data.moisture_content}% (标准≤20%)`);
    }
  }
  
  if (data.hmf !== null && data.hmf !== undefined) {
    if (data.hmf > 40) {
      passed = false;
      issues.push(`羟甲基糠醛(HMF)超标: ${data.hmf}mg/kg (标准≤40mg/kg)`);
    }
  }
  
  if (data.diastase_activity !== null && data.diastase_activity !== undefined) {
    if (data.diastase_activity < 8) {
      passed = false;
      issues.push(`淀粉酶活性过低: ${data.diastase_activity} (标准≥8)`);
    }
  }
  
  if (data.sucrose !== null && data.sucrose !== undefined) {
    if (data.sucrose > 5) {
      passed = false;
      issues.push(`蔗糖含量过高: ${data.sucrose}g/100g (标准≤5g/100g)`);
    }
  }
  
  if (data.reducing_sugar !== null && data.reducing_sugar !== undefined) {
    if (data.reducing_sugar < 60) {
      passed = false;
      issues.push(`还原糖含量过低: ${data.reducing_sugar}g/100g (标准≥60g/100g)`);
    }
  }
  
  return { passed, issues };
}

router.post('/', (req, res) => {
  const {
    batch_id, test_date, moisture_content, hmf, diastase_activity,
    ph_value, conductivity, color, total_acid, sucrose,
    reducing_sugar, proline, water_insoluble_matter, ash_content,
    tested_by, test_standard, notes
  } = req.body;
  
  if (!batch_id || !test_date) {
    return res.status(400).json({ error: '批次和检测日期不能为空' });
  }
  
  const batch = db.prepare('SELECT id FROM harvest_batches WHERE id = ?').get(batch_id);
  if (!batch) {
    return res.status(404).json({ error: '批次不存在' });
  }
  
  const existing = db.prepare('SELECT id FROM quality_tests WHERE batch_id = ?').get(batch_id);
  if (existing) {
    return res.status(400).json({ error: '该批次已有质检记录，请编辑更新' });
  }
  
  const { passed, issues } = evaluateQuality({
    moisture_content, hmf, diastase_activity, sucrose, reducing_sugar
  });
  
  const result = passed ? 'qualified' : 'unqualified';
  
  const createTest = db.transaction(() => {
    const stmt = db.prepare(`
      INSERT INTO quality_tests 
      (batch_id, test_date, moisture_content, hmf, diastase_activity,
       ph_value, conductivity, color, total_acid, sucrose,
       reducing_sugar, proline, water_insoluble_matter, ash_content,
       tested_by, test_standard, result, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    
    const testResult = stmt.run(
      batch_id, test_date, moisture_content || null, hmf || null,
      diastase_activity || null, ph_value || null, conductivity || null,
      color || null, total_acid || null, sucrose || null,
      reducing_sugar || null, proline || null, water_insoluble_matter || null,
      ash_content || null, tested_by || null, test_standard || null,
      result, notes || null
    );
    
    db.prepare(`
      UPDATE harvest_batches SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(result, batch_id);
    
    return testResult.lastInsertRowid;
  });
  
  try {
    const testId = createTest();
    const test = db.prepare('SELECT * FROM quality_tests WHERE id = ?').get(testId);
    test.quality_issues = issues;
    res.status(201).json(test);
  } catch (err) {
    res.status(500).json({ error: '创建质检记录失败', message: err.message });
  }
});

router.put('/:id', (req, res) => {
  const {
    test_date, moisture_content, hmf, diastase_activity,
    ph_value, conductivity, color, total_acid, sucrose,
    reducing_sugar, proline, water_insoluble_matter, ash_content,
    tested_by, test_standard, result, notes
  } = req.body;
  
  const test = db.prepare('SELECT * FROM quality_tests WHERE id = ?').get(req.params.id);
  if (!test) {
    return res.status(404).json({ error: '质检记录不存在' });
  }
  
  const evalResult = evaluateQuality({
    moisture_content: moisture_content ?? test.moisture_content,
    hmf: hmf ?? test.hmf,
    diastase_activity: diastase_activity ?? test.diastase_activity,
    sucrose: sucrose ?? test.sucrose,
    reducing_sugar: reducing_sugar ?? test.reducing_sugar
  });
  
  const finalResult = result || (evalResult.passed ? 'qualified' : 'unqualified');
  
  const updateTest = db.transaction(() => {
    const stmt = db.prepare(`
      UPDATE quality_tests SET 
        test_date = COALESCE(?, test_date),
        moisture_content = COALESCE(?, moisture_content),
        hmf = COALESCE(?, hmf),
        diastase_activity = COALESCE(?, diastase_activity),
        ph_value = COALESCE(?, ph_value),
        conductivity = COALESCE(?, conductivity),
        color = COALESCE(?, color),
        total_acid = COALESCE(?, total_acid),
        sucrose = COALESCE(?, sucrose),
        reducing_sugar = COALESCE(?, reducing_sugar),
        proline = COALESCE(?, proline),
        water_insoluble_matter = COALESCE(?, water_insoluble_matter),
        ash_content = COALESCE(?, ash_content),
        tested_by = COALESCE(?, tested_by),
        test_standard = COALESCE(?, test_standard),
        result = COALESCE(?, result),
        notes = COALESCE(?, notes)
      WHERE id = ?
    `);
    
    stmt.run(
      test_date, moisture_content, hmf, diastase_activity,
      ph_value, conductivity, color, total_acid, sucrose,
      reducing_sugar, proline, water_insoluble_matter, ash_content,
      tested_by, test_standard, finalResult, notes, req.params.id
    );
    
    db.prepare(`
      UPDATE harvest_batches SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(finalResult, test.batch_id);
  });
  
  try {
    updateTest();
    const updated = db.prepare('SELECT * FROM quality_tests WHERE id = ?').get(req.params.id);
    updated.quality_issues = evalResult.issues;
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: '更新质检记录失败', message: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const test = db.prepare('SELECT * FROM quality_tests WHERE id = ?').get(req.params.id);
  if (!test) {
    return res.status(404).json({ error: '质检记录不存在' });
  }
  
  const deleteTest = db.transaction(() => {
    db.prepare('DELETE FROM quality_tests WHERE id = ?').run(req.params.id);
    db.prepare(`
      UPDATE harvest_batches SET status = 'pending', updated_at = CURRENT_TIMESTAMP 
      WHERE id = ?
    `).run(test.batch_id);
  });
  
  try {
    deleteTest();
    res.json({ message: '删除成功' });
  } catch (err) {
    res.status(500).json({ error: '删除失败', message: err.message });
  }
});

module.exports = router;
