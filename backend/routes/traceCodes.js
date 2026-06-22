const express = require('express');
const router = express.Router();
const db = require('../database');
const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');
const path = require('path');
const fs = require('fs');

const uploadsDir = path.join(__dirname, '..', 'uploads', 'qrcodes');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

function generateTraceCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < 16; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

async function generateQRCode(code, traceUrl) {
  const fileName = `${code}.png`;
  const filePath = path.join(uploadsDir, fileName);
  
  await QRCode.toFile(filePath, traceUrl, {
    width: 300,
    margin: 2,
    color: {
      dark: '#000000',
      light: '#ffffff'
    }
  });
  
  return `/uploads/qrcodes/${fileName}`;
}

router.get('/', (req, res) => {
  const { page = 1, pageSize = 10, batch_id, status, product_type, keyword = '' } = req.query;
  const offset = (page - 1) * pageSize;
  
  let whereClause = 'WHERE 1=1';
  let params = [];
  
  if (batch_id) {
    whereClause += ' AND tc.batch_id = ?';
    params.push(batch_id);
  }
  
  if (status) {
    whereClause += ' AND tc.status = ?';
    params.push(status);
  }
  
  if (product_type) {
    whereClause += ' AND tc.product_type = ?';
    params.push(product_type);
  }
  
  if (keyword) {
    whereClause += ' AND (tc.code LIKE ? OR tc.product_name LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`);
  }
  
  const total = db.prepare(`SELECT COUNT(*) as count FROM trace_codes tc ${whereClause}`).get(...params).count;
  
  const codes = db.prepare(`
    SELECT tc.*, b.batch_code, b.honey_type, b.plant_source, f.name as farm_name
    FROM trace_codes tc
    LEFT JOIN harvest_batches b ON tc.batch_id = b.id
    LEFT JOIN farms f ON b.farm_id = f.id
    ${whereClause}
    ORDER BY tc.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(pageSize), offset);
  
  res.json({
    list: codes,
    total,
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  });
});

router.get('/:id', (req, res) => {
  const code = db.prepare(`
    SELECT tc.*, b.batch_code, b.honey_type, b.plant_source,
      b.harvest_date, f.name as farm_name, f.location as farm_location
    FROM trace_codes tc
    LEFT JOIN harvest_batches b ON tc.batch_id = b.id
    LEFT JOIN farms f ON b.farm_id = f.id
    WHERE tc.id = ?
  `).get(req.params.id);
  
  if (!code) {
    return res.status(404).json({ error: '溯源码不存在' });
  }
  
  res.json(code);
});

router.get('/code/:code', (req, res) => {
  const code = db.prepare(`
    SELECT tc.*, b.batch_code, b.honey_type, b.plant_source,
      b.harvest_date, f.name as farm_name, f.location as farm_location
    FROM trace_codes tc
    LEFT JOIN harvest_batches b ON tc.batch_id = b.id
    LEFT JOIN farms f ON b.farm_id = f.id
    WHERE tc.code = ?
  `).get(req.params.code);
  
  if (!code) {
    return res.status(404).json({ error: '溯源码不存在' });
  }
  
  db.prepare('UPDATE trace_codes SET scan_count = scan_count + 1 WHERE id = ?').run(code.id);
  
  res.json({ ...code, scan_count: code.scan_count + 1 });
});

router.post('/', async (req, res) => {
  const {
    batch_id, product_type, product_name, specification,
    production_date, expire_date, net_content, quantity
  } = req.body;
  
  if (!batch_id || !product_name || !quantity || quantity <= 0) {
    return res.status(400).json({ error: '批次、产品名称和数量不能为空' });
  }
  
  const batch = db.prepare('SELECT id FROM harvest_batches WHERE id = ?').get(batch_id);
  if (!batch) {
    return res.status(404).json({ error: '批次不存在' });
  }
  
  try {
    const createdCodes = [];
    
    for (let i = 0; i < quantity; i++) {
      const code = generateTraceCode();
      const traceUrl = `${req.protocol}://${req.get('host')}/trace?code=${code}`;
      const qrCodeUrl = await generateQRCode(code, traceUrl);
      
      const stmt = db.prepare(`
        INSERT INTO trace_codes 
        (code, batch_id, product_type, product_name, specification,
         production_date, expire_date, net_content, qr_code_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      
      const result = stmt.run(
        code, batch_id, product_type || null, product_name,
        specification || null, production_date || null,
        expire_date || null, net_content || null, qrCodeUrl
      );
      
      const newCode = db.prepare('SELECT * FROM trace_codes WHERE id = ?').get(result.lastInsertRowid);
      createdCodes.push(newCode);
    }
    
    res.status(201).json({
      message: `成功生成 ${quantity} 个溯源码`,
      codes: createdCodes,
      total: quantity
    });
  } catch (err) {
    res.status(500).json({ error: '生成溯源码失败', message: err.message });
  }
});

router.put('/:id', (req, res) => {
  const {
    product_type, product_name, specification,
    production_date, expire_date, net_content, status
  } = req.body;
  
  const code = db.prepare('SELECT * FROM trace_codes WHERE id = ?').get(req.params.id);
  if (!code) {
    return res.status(404).json({ error: '溯源码不存在' });
  }
  
  const stmt = db.prepare(`
    UPDATE trace_codes SET 
      product_type = COALESCE(?, product_type),
      product_name = COALESCE(?, product_name),
      specification = COALESCE(?, specification),
      production_date = COALESCE(?, production_date),
      expire_date = COALESCE(?, expire_date),
      net_content = COALESCE(?, net_content),
      status = COALESCE(?, status)
    WHERE id = ?
  `);
  
  stmt.run(
    product_type, product_name, specification,
    production_date, expire_date, net_content, status,
    req.params.id
  );
  
  const updated = db.prepare('SELECT * FROM trace_codes WHERE id = ?').get(req.params.id);
  res.json(updated);
});

router.delete('/:id', (req, res) => {
  const code = db.prepare('SELECT * FROM trace_codes WHERE id = ?').get(req.params.id);
  if (!code) {
    return res.status(404).json({ error: '溯源码不存在' });
  }
  
  db.prepare('DELETE FROM trace_codes WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

router.post('/batch-generate', async (req, res) => {
  const { items } = req.body;
  
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: '请提供生成配置列表' });
  }
  
  try {
    let totalCount = 0;
    const allCodes = [];
    
    for (const item of items) {
      const {
        batch_id, product_type, product_name, specification,
        production_date, expire_date, net_content, quantity
      } = item;
      
      if (!batch_id || !product_name || !quantity || quantity <= 0) {
        continue;
      }
      
      const batch = db.prepare('SELECT id FROM harvest_batches WHERE id = ?').get(batch_id);
      if (!batch) continue;
      
      for (let i = 0; i < quantity; i++) {
        const code = generateTraceCode();
        const traceUrl = `${req.protocol}://${req.get('host')}/trace?code=${code}`;
        const qrCodeUrl = await generateQRCode(code, traceUrl);
        
        const stmt = db.prepare(`
          INSERT INTO trace_codes 
          (code, batch_id, product_type, product_name, specification,
           production_date, expire_date, net_content, qr_code_url)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        
        stmt.run(
          code, batch_id, product_type || null, product_name,
          specification || null, production_date || null,
          expire_date || null, net_content || null, qrCodeUrl
        );
        
        totalCount++;
      }
    }
    
    res.status(201).json({
      message: `成功生成 ${totalCount} 个溯源码`,
      total: totalCount
    });
  } catch (err) {
    res.status(500).json({ error: '批量生成溯源码失败', message: err.message });
  }
});

module.exports = router;
