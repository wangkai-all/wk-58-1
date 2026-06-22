const express = require('express');
const router = express.Router();
const db = require('../database');
const { v4: uuidv4 } = require('uuid');

function generateOrderNo() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `ORD${year}${month}${day}${random}`;
}

router.get('/', (req, res) => {
  const { page = 1, pageSize = 10, status, order_type, keyword = '' } = req.query;
  const offset = (page - 1) * pageSize;
  
  let whereClause = 'WHERE 1=1';
  let params = [];
  
  if (status) {
    whereClause += ' AND o.status = ?';
    params.push(status);
  }
  
  if (order_type) {
    whereClause += ' AND o.order_type = ?';
    params.push(order_type);
  }
  
  if (keyword) {
    whereClause += ' AND (o.order_no LIKE ? OR o.customer_name LIKE ? OR o.customer_phone LIKE ?)';
    params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
  }
  
  const total = db.prepare(`SELECT COUNT(*) as count FROM orders o ${whereClause}`).get(...params).count;
  
  const orders = db.prepare(`
    SELECT o.*
    FROM orders o
    ${whereClause}
    ORDER BY o.created_at DESC
    LIMIT ? OFFSET ?
  `).all(...params, parseInt(pageSize), offset);
  
  res.json({
    list: orders,
    total,
    page: parseInt(page),
    pageSize: parseInt(pageSize)
  });
});

router.get('/:id', (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!order) {
    return res.status(404).json({ error: '订单不存在' });
  }
  
  const items = db.prepare(`
    SELECT oi.*, tc.code as trace_code, tc.qr_code_url
    FROM order_items oi
    LEFT JOIN trace_codes tc ON oi.trace_code_id = tc.id
    WHERE oi.order_id = ?
    ORDER BY oi.id
  `).all(req.params.id);
  
  order.items = items;
  res.json(order);
});

router.post('/', (req, res) => {
  const {
    customer_name, customer_phone, customer_address,
    items, order_type, subscription_plan, subscription_months, remark
  } = req.body;
  
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: '订单商品不能为空' });
  }
  
  const createOrder = db.transaction(() => {
    const order_no = generateOrderNo();
    let total_amount = 0;
    
    const orderItems = [];
    for (const item of items) {
      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
      if (!product) {
        throw new Error(`产品ID ${item.product_id} 不存在`);
      }
      if (product.stock < item.quantity) {
        throw new Error(`产品 ${product.name} 库存不足`);
      }
      
      const subtotal = parseFloat((product.price * item.quantity).toFixed(2));
      total_amount += subtotal;
      
      orderItems.push({
        product_id: item.product_id,
        product_name: product.name,
        quantity: item.quantity,
        unit_price: product.price,
        subtotal,
        batch_id: item.batch_id || null
      });
    }
    
    const orderStmt = db.prepare(`
      INSERT INTO orders 
      (order_no, customer_name, customer_phone, customer_address, 
       total_amount, status, order_type, subscription_plan, subscription_months, remark)
      VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)
    `);
    
    const orderResult = orderStmt.run(
      order_no, customer_name || null, customer_phone || null,
      customer_address || null, total_amount,
      order_type || 'normal', subscription_plan || null,
      subscription_months || null, remark || null
    );
    
    const orderId = orderResult.lastInsertRowid;
    
    for (const item of orderItems) {
      const itemStmt = db.prepare(`
        INSERT INTO order_items 
        (order_id, product_id, product_name, quantity, unit_price, subtotal, batch_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      itemStmt.run(orderId, item.product_id, item.product_name, item.quantity, item.unit_price, item.subtotal, item.batch_id);
    }
    
    return orderId;
  });
  
  try {
    const orderId = createOrder();
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
    order.items = items;
    res.status(201).json(order);
  } catch (err) {
    res.status(500).json({ error: '创建订单失败', message: err.message });
  }
});

router.put('/:id/status', (req, res) => {
  const { status } = req.body;
  
  if (!status) {
    return res.status(400).json({ error: '状态不能为空' });
  }
  
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!order) {
    return res.status(404).json({ error: '订单不存在' });
  }
  
  const validStatuses = ['pending', 'paid', 'shipped', 'completed', 'cancelled', 'refunded'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: '无效的订单状态' });
  }
  
  const updateStatus = db.transaction(() => {
    db.prepare(`
      UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).run(status, req.params.id);
    
    if (status === 'paid' && order.status !== 'paid') {
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(req.params.id);
      
      for (const item of items) {
        const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
        if (product) {
          const newStock = Math.max(0, product.stock - item.quantity);
          db.prepare('UPDATE products SET stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newStock, item.product_id);
        }
        
        let batchId = item.batch_id;
        if (!batchId) {
          const batchRelation = db.prepare(`
            SELECT pb.batch_id, pb.quantity 
            FROM product_batches pb
            WHERE pb.product_id = ?
            ORDER BY pb.id
            LIMIT 1
          `).get(item.product_id);
          
          if (batchRelation) {
            batchId = batchRelation.batch_id;
            db.prepare('UPDATE order_items SET batch_id = ? WHERE id = ?').run(batchId, item.id);
          }
        }
        
        if (batchId) {
          const batch = db.prepare('SELECT * FROM harvest_batches WHERE id = ?').get(batchId);
          if (batch) {
            const product = db.prepare('SELECT net_content FROM products WHERE id = ?').get(item.product_id);
            const deductWeight = (product?.net_content || 500) * item.quantity / 1000;
            
            if (batch.remaining_weight >= deductWeight) {
              const newRemaining = parseFloat((batch.remaining_weight - deductWeight).toFixed(2));
              
              db.prepare(`
                UPDATE harvest_batches SET remaining_weight = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
              `).run(newRemaining, batchId);
              
              db.prepare(`
                INSERT INTO inventory_logs 
                (batch_id, change_type, change_weight, remaining_weight, order_id, order_item_id, remark)
                VALUES (?, 'out', ?, ?, ?, ?, '订单出库')
              `).run(batchId, -deductWeight, newRemaining, req.params.id, item.id);
            }
          }
        }
      }
    }
    
    if (status === 'cancelled' && order.status === 'paid') {
      const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(req.params.id);
      
      for (const item of items) {
        const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.product_id);
        if (product) {
          const newStock = product.stock + item.quantity;
          db.prepare('UPDATE products SET stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(newStock, item.product_id);
        }
        
        if (item.batch_id) {
          const batch = db.prepare('SELECT * FROM harvest_batches WHERE id = ?').get(item.batch_id);
          if (batch) {
            const product = db.prepare('SELECT net_content FROM products WHERE id = ?').get(item.product_id);
            const refundWeight = (product?.net_content || 500) * item.quantity / 1000;
            const newRemaining = parseFloat((batch.remaining_weight + refundWeight).toFixed(2));
            
            db.prepare(`
              UPDATE harvest_batches SET remaining_weight = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
            `).run(newRemaining, item.batch_id);
            
            db.prepare(`
              INSERT INTO inventory_logs 
              (batch_id, change_type, change_weight, remaining_weight, order_id, order_item_id, remark)
              VALUES (?, 'in', ?, ?, ?, ?, '订单取消退回')
            `).run(item.batch_id, refundWeight, newRemaining, req.params.id, item.id);
          }
        }
      }
    }
  });
  
  try {
    updateStatus();
    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: '更新订单状态失败', message: err.message });
  }
});

router.put('/:id/assign-trace-code', (req, res) => {
  const { order_item_id, trace_code_id } = req.body;
  
  if (!order_item_id || !trace_code_id) {
    return res.status(400).json({ error: '订单项和溯源码不能为空' });
  }
  
  const orderItem = db.prepare('SELECT * FROM order_items WHERE id = ?').get(order_item_id);
  if (!orderItem) {
    return res.status(404).json({ error: '订单项不存在' });
  }
  
  if (orderItem.order_id != req.params.id) {
    return res.status(400).json({ error: '订单项不属于该订单' });
  }
  
  const traceCode = db.prepare('SELECT * FROM trace_codes WHERE id = ?').get(trace_code_id);
  if (!traceCode) {
    return res.status(404).json({ error: '溯源码不存在' });
  }
  
  if (traceCode.status !== 'active') {
    return res.status(400).json({ error: '该溯源码已被使用' });
  }
  
  const assignCode = db.transaction(() => {
    db.prepare('UPDATE order_items SET trace_code_id = ? WHERE id = ?').run(trace_code_id, order_item_id);
    db.prepare('UPDATE trace_codes SET status = "used" WHERE id = ?').run(trace_code_id);
  });
  
  try {
    assignCode();
    res.json({ message: '溯源码绑定成功' });
  } catch (err) {
    res.status(500).json({ error: '绑定溯源码失败', message: err.message });
  }
});

router.delete('/:id', (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id);
  if (!order) {
    return res.status(404).json({ error: '订单不存在' });
  }
  
  db.prepare('DELETE FROM orders WHERE id = ?').run(req.params.id);
  res.json({ message: '删除成功' });
});

module.exports = router;
