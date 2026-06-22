const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(path.join(dataDir, 'beefarm.db'));
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS farms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      location TEXT NOT NULL,
      area REAL,
      manager TEXT,
      phone TEXT,
      description TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS hives (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      farm_id INTEGER NOT NULL,
      hive_code TEXT UNIQUE NOT NULL,
      bee_species TEXT NOT NULL,
      install_date DATE,
      status TEXT DEFAULT 'active',
      queen_age INTEGER,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (farm_id) REFERENCES farms(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS health_checks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hive_id INTEGER NOT NULL,
      check_date DATE NOT NULL,
      bee_count INTEGER,
      honey_stores REAL,
      pollen_stores REAL,
      brood_pattern TEXT,
      disease_detected INTEGER DEFAULT 0,
      disease_type TEXT,
      treatment TEXT,
      overall_health TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (hive_id) REFERENCES hives(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS honey_plants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      flowering_season TEXT,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS harvest_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_code TEXT UNIQUE NOT NULL,
      farm_id INTEGER NOT NULL,
      harvest_date DATE NOT NULL,
      honey_type TEXT NOT NULL,
      plant_source TEXT,
      total_weight REAL NOT NULL,
      remaining_weight REAL NOT NULL,
      unit TEXT DEFAULT 'kg',
      beekeeper TEXT,
      harvest_method TEXT,
      temperature REAL,
      humidity REAL,
      status TEXT DEFAULT 'pending',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (farm_id) REFERENCES farms(id)
    );

    CREATE TABLE IF NOT EXISTS batch_hives (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL,
      hive_id INTEGER NOT NULL,
      FOREIGN KEY (batch_id) REFERENCES harvest_batches(id) ON DELETE CASCADE,
      FOREIGN KEY (hive_id) REFERENCES hives(id) ON DELETE CASCADE,
      UNIQUE(batch_id, hive_id)
    );

    CREATE TABLE IF NOT EXISTS quality_tests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL UNIQUE,
      test_date DATE NOT NULL,
      moisture_content REAL,
      hmf REAL,
      diastase_activity REAL,
      ph_value REAL,
      conductivity REAL,
      color TEXT,
      total_acid REAL,
      sucrose REAL,
      reducing_sugar REAL,
      proline REAL,
      water_insoluble_matter REAL,
      ash_content REAL,
      tested_by TEXT,
      test_standard TEXT,
      result TEXT DEFAULT 'pending',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES harvest_batches(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS trace_codes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      batch_id INTEGER NOT NULL,
      product_type TEXT,
      product_name TEXT,
      specification TEXT,
      production_date DATE,
      expire_date DATE,
      net_content REAL,
      status TEXT DEFAULT 'active',
      qr_code_url TEXT,
      scan_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES harvest_batches(id)
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      category TEXT,
      price REAL NOT NULL,
      original_price REAL,
      image TEXT,
      description TEXT,
      specification TEXT,
      net_content REAL,
      unit TEXT DEFAULT 'g',
      stock INTEGER DEFAULT 0,
      status TEXT DEFAULT 'on_sale',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS product_batches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      batch_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      FOREIGN KEY (batch_id) REFERENCES harvest_batches(id)
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_no TEXT UNIQUE NOT NULL,
      customer_name TEXT,
      customer_phone TEXT,
      customer_address TEXT,
      total_amount REAL NOT NULL,
      status TEXT DEFAULT 'pending',
      order_type TEXT DEFAULT 'normal',
      subscription_plan TEXT,
      subscription_months INTEGER,
      remark TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      subtotal REAL NOT NULL,
      batch_id INTEGER,
      trace_code_id INTEGER,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id)
    );

    CREATE TABLE IF NOT EXISTS inventory_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      batch_id INTEGER NOT NULL,
      change_type TEXT NOT NULL,
      change_weight REAL NOT NULL,
      remaining_weight REAL NOT NULL,
      order_id INTEGER,
      order_item_id INTEGER,
      remark TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (batch_id) REFERENCES harvest_batches(id)
    );
  `);

  const plantCount = db.prepare('SELECT COUNT(*) as count FROM honey_plants').get().count;
  if (plantCount === 0) {
    const plants = [
      { name: '洋槐', flowering_season: '4-5月', description: '洋槐蜜呈水白色，透明状，具有槐花香味' },
      { name: '荆条', flowering_season: '6-7月', description: '荆条蜜呈浅琥珀色，结晶细腻' },
      { name: '椴树', flowering_season: '7-8月', description: '椴树蜜为浅琥珀色，结晶洁白细腻' },
      { name: '枣花', flowering_season: '5-6月', description: '枣花蜜呈琥珀色，蜜汁透明' },
      { name: '油菜花', flowering_season: '3-4月', description: '油菜蜜呈浅琥珀色，略混浊' },
      { name: '荔枝', flowering_season: '3-4月', description: '荔枝蜜呈浅琥珀色，有荔枝花香' },
      { name: '龙眼', flowering_season: '4-5月', description: '龙眼蜜呈琥珀色，有龙眼香气' },
      { name: '枇杷', flowering_season: '11-12月', description: '枇杷蜜呈浅琥珀色，有枇杷香味' },
    ];
    const insertPlant = db.prepare('INSERT INTO honey_plants (name, flowering_season, description) VALUES (?, ?, ?)');
    const transaction = db.transaction(() => {
      plants.forEach(p => insertPlant.run(p.name, p.flowering_season, p.description));
    });
    transaction();
  }

  const productCount = db.prepare('SELECT COUNT(*) as count FROM products').get().count;
  if (productCount === 0) {
    const products = [
      { name: '洋槐蜜 500g', type: 'raw_honey', category: '原蜜', price: 88.00, original_price: 108.00, specification: '500g/瓶', net_content: 500, unit: 'g', description: '纯天然洋槐蜜，水白色透明' },
      { name: '荆条蜜 500g', type: 'raw_honey', category: '原蜜', price: 68.00, original_price: 88.00, specification: '500g/瓶', net_content: 500, unit: 'g', description: '天然荆条蜜，浅琥珀色' },
      { name: '椴树雪蜜 500g', type: 'raw_honey', category: '原蜜', price: 98.00, original_price: 128.00, specification: '500g/瓶', net_content: 500, unit: 'g', description: '长白山椴树雪蜜，结晶细腻' },
      { name: '蜂蜜礼盒装', type: 'gift_box', category: '礼盒', price: 258.00, original_price: 318.00, specification: '500g×3瓶', net_content: 1500, unit: 'g', description: '精选三种蜂蜜，高档礼盒包装' },
      { name: '尊享蜂蜜礼盒', type: 'gift_box', category: '礼盒', price: 398.00, original_price: 488.00, specification: '500g×4瓶', net_content: 2000, unit: 'g', description: '四款珍稀蜂蜜，高端礼品首选' },
      { name: '月度订阅套餐', type: 'subscription', category: '订阅', price: 168.00, original_price: 218.00, specification: '500g×1瓶/月', net_content: 500, unit: 'g', description: '每月精选一款当季蜂蜜' },
      { name: '季度订阅套餐', type: 'subscription', category: '订阅', price: 468.00, original_price: 624.00, specification: '500g×3瓶', net_content: 1500, unit: 'g', description: '连续三个月，每月一瓶' },
      { name: '年度订阅套餐', type: 'subscription', category: '订阅', price: 1680.00, original_price: 2544.00, specification: '500g×12瓶', net_content: 6000, unit: 'g', description: '全年12个月，每月精选' },
    ];
    const insertProduct = db.prepare(`INSERT INTO products (name, type, category, price, original_price, specification, net_content, unit, description, stock, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'on_sale')`);
    const transaction = db.transaction(() => {
      products.forEach(p => insertProduct.run(p.name, p.type, p.category, p.price, p.original_price, p.specification, p.net_content, p.unit, p.description));
    });
    transaction();
  }
}

initDatabase();

module.exports = db;
