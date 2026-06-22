const express = require('express');
const router = express.Router();
const db = require('../database');

router.get('/', (req, res) => {
  const { code } = req.query;
  
  if (!code) {
    return res.status(400).json({ error: '请提供溯源码' });
  }
  
  const traceCode = db.prepare(`
    SELECT tc.*, b.batch_code, b.honey_type, b.plant_source,
      b.harvest_date, b.beekeeper, b.harvest_method,
      b.temperature, b.humidity, b.notes as batch_notes,
      f.id as farm_id, f.name as farm_name, f.location as farm_location,
      f.area as farm_area, f.manager as farm_manager, f.phone as farm_phone,
      f.description as farm_description,
      qt.test_date, qt.moisture_content, qt.hmf, qt.diastase_activity,
      qt.ph_value, qt.conductivity, qt.color, qt.total_acid,
      qt.sucrose, qt.reducing_sugar, qt.proline,
      qt.water_insoluble_matter, qt.ash_content, qt.tested_by,
      qt.test_standard, qt.result as quality_result, qt.notes as quality_notes
    FROM trace_codes tc
    LEFT JOIN harvest_batches b ON tc.batch_id = b.id
    LEFT JOIN farms f ON b.farm_id = f.id
    LEFT JOIN quality_tests qt ON b.id = qt.batch_id
    WHERE tc.code = ?
  `).get(code);
  
  if (!traceCode) {
    return res.status(404).json({ error: '溯源码不存在，请检查输入是否正确' });
  }
  
  db.prepare('UPDATE trace_codes SET scan_count = scan_count + 1 WHERE id = ?').run(traceCode.id);
  
  const hives = db.prepare(`
    SELECT h.id, h.hive_code, h.bee_species, h.status
    FROM batch_hives bh
    LEFT JOIN hives h ON bh.hive_id = h.id
    WHERE bh.batch_id = ?
    ORDER BY h.hive_code
  `).all(traceCode.batch_id);
  
  const recentHealthChecks = db.prepare(`
    SELECT hc.check_date, hc.overall_health, h.hive_code
    FROM health_checks hc
    LEFT JOIN hives h ON hc.hive_id = h.id
    WHERE h.farm_id = ?
    ORDER BY hc.check_date DESC
    LIMIT 5
  `).all(traceCode.farm_id);
  
  const traceChain = [
    {
      step: 1,
      title: '蜂场养殖',
      date: null,
      location: traceCode.farm_location,
      description: `${traceCode.farm_name}，位于${traceCode.farm_location}，养殖面积${traceCode.farm_area || '未知'}亩，由${traceCode.farm_manager || '专业团队'}管理。`,
      details: {
        farm_name: traceCode.farm_name,
        farm_location: traceCode.farm_location,
        farm_area: traceCode.farm_area,
        farm_manager: traceCode.farm_manager,
        farm_phone: traceCode.farm_phone
      }
    },
    {
      step: 2,
      title: '采蜜生产',
      date: traceCode.harvest_date,
      location: traceCode.farm_location,
      description: `${traceCode.beekeeper || '专业蜂农'}于${traceCode.harvest_date || '采蜜期'}采用${traceCode.harvest_method || '传统摇蜜方式'}采集${traceCode.honey_type}，源自${traceCode.plant_source || '天然蜜源植物'}。`,
      details: {
        batch_code: traceCode.batch_code,
        honey_type: traceCode.honey_type,
        plant_source: traceCode.plant_source,
        harvest_date: traceCode.harvest_date,
        beekeeper: traceCode.beekeeper,
        harvest_method: traceCode.harvest_method,
        temperature: traceCode.temperature,
        humidity: traceCode.humidity
      }
    },
    {
      step: 3,
      title: '质量检测',
      date: traceCode.test_date,
      location: '质检中心',
      description: traceCode.quality_result === 'qualified' 
        ? `产品经过严格质检，各项指标均符合${traceCode.test_standard || '国家标准'}，检测结果为合格。`
        : `产品质检结果：${traceCode.quality_result || '待检测'}`,
      details: {
        test_date: traceCode.test_date,
        tested_by: traceCode.tested_by,
        test_standard: traceCode.test_standard,
        result: traceCode.quality_result,
        moisture_content: traceCode.moisture_content,
        hmf: traceCode.hmf,
        diastase_activity: traceCode.diastase_activity,
        ph_value: traceCode.ph_value,
        sucrose: traceCode.sucrose,
        reducing_sugar: traceCode.reducing_sugar
      }
    },
    {
      step: 4,
      title: '包装出厂',
      date: traceCode.production_date,
      description: `产品名称：${traceCode.product_name}，规格：${traceCode.specification || '标准装'}，净含量：${traceCode.net_content || '未知'}g，生产日期：${traceCode.production_date || '见包装'}，保质期至：${traceCode.expire_date || '见包装'}。`,
      details: {
        product_name: traceCode.product_name,
        product_type: traceCode.product_type,
        specification: traceCode.specification,
        net_content: traceCode.net_content,
        production_date: traceCode.production_date,
        expire_date: traceCode.expire_date
      }
    },
    {
      step: 5,
      title: '消费查询',
      date: new Date().toISOString().split('T')[0],
      description: `感谢您购买本产品，这是第 ${traceCode.scan_count + 1} 次扫码查询。`,
      details: {
        scan_count: traceCode.scan_count + 1,
        trace_code: code
      }
    }
  ];
  
  res.json({
    success: true,
    trace_code: code,
    product_info: {
      name: traceCode.product_name,
      type: traceCode.product_type,
      specification: traceCode.specification,
      net_content: traceCode.net_content,
      production_date: traceCode.production_date,
      expire_date: traceCode.expire_date
    },
    batch_info: {
      batch_code: traceCode.batch_code,
      honey_type: traceCode.honey_type,
      plant_source: traceCode.plant_source,
      harvest_date: traceCode.harvest_date
    },
    farm_info: {
      name: traceCode.farm_name,
      location: traceCode.farm_location,
      area: traceCode.farm_area,
      manager: traceCode.farm_manager
    },
    quality_info: {
      test_date: traceCode.test_date,
      result: traceCode.quality_result,
      tested_by: traceCode.tested_by,
      test_standard: traceCode.test_standard,
      moisture_content: traceCode.moisture_content,
      hmf: traceCode.hmf,
      diastase_activity: traceCode.diastase_activity,
      ph_value: traceCode.ph_value,
      conductivity: traceCode.conductivity,
      total_acid: traceCode.total_acid,
      sucrose: traceCode.sucrose,
      reducing_sugar: traceCode.reducing_sugar,
      proline: traceCode.proline,
      water_insoluble_matter: traceCode.water_insoluble_matter,
      ash_content: traceCode.ash_content
    },
    hives,
    recent_health_checks: recentHealthChecks,
    trace_chain: traceChain,
    scan_count: traceCode.scan_count + 1
  });
});

router.get('/batch/:batchCode', (req, res) => {
  const { batchCode } = req.params;
  
  const batch = db.prepare(`
    SELECT b.*, f.name as farm_name, f.location as farm_location,
      f.area as farm_area, f.manager as farm_manager,
      qt.test_date, qt.moisture_content, qt.hmf, qt.diastase_activity,
      qt.result as quality_result
    FROM harvest_batches b
    LEFT JOIN farms f ON b.farm_id = f.id
    LEFT JOIN quality_tests qt ON b.id = qt.batch_id
    WHERE b.batch_code = ?
  `).get(batchCode);
  
  if (!batch) {
    return res.status(404).json({ error: '批次不存在' });
  }
  
  const hives = db.prepare(`
    SELECT h.*
    FROM batch_hives bh
    LEFT JOIN hives h ON bh.hive_id = h.id
    WHERE bh.batch_id = ?
    ORDER BY h.hive_code
  `).all(batch.id);
  
  const traceCodes = db.prepare(`
    SELECT id, code, product_name, specification, production_date, status
    FROM trace_codes
    WHERE batch_id = ?
    ORDER BY created_at DESC
    LIMIT 50
  `).all(batch.id);
  
  const inventoryLogs = db.prepare(`
    SELECT * FROM inventory_logs 
    WHERE batch_id = ? 
    ORDER BY created_at DESC
  `).all(batch.id);
  
  res.json({
    batch,
    hives,
    trace_codes: traceCodes,
    inventory_logs: inventoryLogs
  });
});

module.exports = router;
