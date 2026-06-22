const db = require('./database');

function seedDemoData() {
  console.log('开始初始化演示数据...');
  
  const farmCount = db.prepare('SELECT COUNT(*) as count FROM farms').get().count;
  if (farmCount > 0) {
    console.log('已有数据，跳过初始化');
    return;
  }
  
  const insertFarm = db.prepare(`
    INSERT INTO farms (name, location, area, manager, phone, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  
  const farm1 = insertFarm.run(
    '金蜜蜂生态蜂场',
    '陕西省宝鸡市太白县黄柏塬镇',
    500,
    '张建国',
    '13800138001',
    '位于秦岭山脉深处，海拔1200米，原生态环境，远离城市污染'
  ).lastInsertRowid;
  
  const farm2 = insertFarm.run(
    '百花源养蜂基地',
    '云南省曲靖市罗平县板桥镇',
    300,
    '李明华',
    '13800138002',
    '云南罗平油菜花基地，每年春季万亩油菜花盛开'
  ).lastInsertRowid;
  
  const farm3 = insertFarm.run(
    '长白山椴树蜜蜂场',
    '吉林省白山市抚松县松江河镇',
    800,
    '王大勇',
    '13800138003',
    '长白山原始森林，百年椴树林，高品质椴树蜜产地'
  ).lastInsertRowid;
  
  console.log('✅ 蜂场数据初始化完成');
  
  const insertHive = db.prepare(`
    INSERT INTO hives (farm_id, hive_code, bee_species, install_date, status, queen_age, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  
  const beeSpecies = ['意大利蜂', '中华蜜蜂', '东北黑蜂', '高加索蜂'];
  
  for (let i = 1; i <= 30; i++) {
    const farmId = i <= 12 ? farm1 : i <= 20 ? farm2 : farm3;
    const species = i <= 12 ? beeSpecies[0] : i <= 20 ? beeSpecies[1] : beeSpecies[2];
    insertHive.run(
      farmId,
      `HIVE-${String(i).padStart(3, '0')}`,
      species,
      `2023-${String(Math.floor(Math.random() * 12) + 1).padStart(2, '0')}-${String(Math.floor(Math.random() * 28) + 1).padStart(2, '0')}`,
      Math.random() > 0.1 ? 'active' : 'inactive',
      Math.floor(Math.random() * 24) + 6,
      `第${i}号蜂箱`
    );
  }
  
  console.log('✅ 蜂箱数据初始化完成 (30个)');
  
  const insertHealthCheck = db.prepare(`
    INSERT INTO health_checks (hive_id, check_date, bee_count, honey_stores, pollen_stores, brood_pattern, disease_detected, overall_health, notes)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)
  `);
  
  for (let i = 1; i <= 30; i++) {
    for (let j = 0; j < 3; j++) {
      const month = 3 + j * 2;
      insertHealthCheck.run(
        i,
        `2024-${String(month).padStart(2, '0')}-15`,
        Math.floor(Math.random() * 20000) + 10000,
        parseFloat((Math.random() * 15 + 5).toFixed(1)),
        parseFloat((Math.random() * 3 + 1).toFixed(1)),
        Math.random() > 0.3 ? '整齐' : '一般',
        Math.random() > 0.2 ? 'good' : 'normal',
        `第${j + 1}次常规检查`
      );
    }
  }
  
  console.log('✅ 健康检查数据初始化完成');
  
  const insertBatch = db.prepare(`
    INSERT INTO harvest_batches (batch_code, farm_id, harvest_date, honey_type, plant_source, total_weight, remaining_weight, unit, beekeeper, harvest_method, temperature, humidity, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const batches = [
    { farm: farm1, type: '洋槐蜜', plant: '洋槐', date: '2024-05-10', weight: 150, beekeeper: '张师傅', status: 'qualified' },
    { farm: farm1, type: '洋槐蜜', plant: '洋槐', date: '2024-05-25', weight: 120, beekeeper: '张师傅', status: 'qualified' },
    { farm: farm1, type: '枣花蜜', plant: '枣树', date: '2024-06-15', weight: 80, beekeeper: '李师傅', status: 'pending' },
    { farm: farm2, type: '油菜花蜜', plant: '油菜花', date: '2024-03-20', weight: 200, beekeeper: '王师傅', status: 'qualified' },
    { farm: farm2, type: '荔枝蜜', plant: '荔枝', date: '2024-04-05', weight: 90, beekeeper: '陈师傅', status: 'unqualified' },
    { farm: farm3, type: '椴树蜜', plant: '椴树', date: '2024-07-15', weight: 180, beekeeper: '赵师傅', status: 'qualified' },
    { farm: farm3, type: '椴树蜜', plant: '椴树', date: '2024-07-28', weight: 165, beekeeper: '赵师傅', status: 'qualified' },
    { farm: farm1, type: '百花蜜', plant: '百花', date: '2024-08-10', weight: 100, beekeeper: '张师傅', status: 'pending' },
  ];
  
  const batchIds = [];
  batches.forEach((b, i) => {
    const batchCode = `HB2024${String(b.date.split('-')[1] + b.date.split('-')[2]).padStart(4, '0')}${String(i + 1).padStart(2, '0')}`;
    const id = insertBatch.run(
      batchCode, b.farm, b.date, b.type, b.plant, b.weight, b.weight, 'kg',
      b.beekeeper, '摇蜜', 25 + Math.random() * 5, 55 + Math.random() * 15, b.status,
      `${b.type} 第${i + 1}批次`
    ).lastInsertRowid;
    batchIds.push(id);
  });
  
  console.log('✅ 批次数据初始化完成 (8个批次)');
  
  const insertBatchHive = db.prepare('INSERT OR IGNORE INTO batch_hives (batch_id, hive_id) VALUES (?, ?)');
  
  batchIds.forEach((batchId, idx) => {
    const startHive = idx < 3 ? 1 : idx < 5 ? 13 : 21;
    const count = 4 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) {
      insertBatchHive.run(batchId, startHive + i);
    }
  });
  
  console.log('✅ 批次-蜂箱关联完成');
  
  const insertQualityTest = db.prepare(`
    INSERT INTO quality_tests (batch_id, test_date, moisture_content, hmf, diastase_activity, ph_value, conductivity, color, total_acid, sucrose, reducing_sugar, proline, water_insoluble_matter, ash_content, tested_by, test_standard, result, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  
  const qualifiedTests = [
    { moisture: 17.5, hmf: 15.2, diastase: 12.5, ph: 4.2, conductivity: 0.25, color: '水白色', total_acid: 25.5, sucrose: 2.5, reducing: 72.5, proline: 450, insoluble: 0.05, ash: 0.15 },
    { moisture: 18.2, hmf: 12.8, diastase: 15.0, ph: 4.5, conductivity: 0.22, color: '水白色', total_acid: 22.0, sucrose: 3.0, reducing: 75.0, proline: 520, insoluble: 0.03, ash: 0.12 },
    { moisture: 16.8, hmf: 18.5, diastase: 10.5, ph: 3.9, conductivity: 0.18, color: '浅琥珀色', total_acid: 28.0, sucrose: 1.8, reducing: 70.0, proline: 380, insoluble: 0.08, ash: 0.18 },
    { moisture: 17.0, hmf: 10.5, diastase: 14.0, ph: 4.0, conductivity: 0.20, color: '白色', total_acid: 20.0, sucrose: 2.0, reducing: 78.0, proline: 600, insoluble: 0.02, ash: 0.10 },
    { moisture: 17.8, hmf: 14.0, diastase: 11.5, ph: 4.3, conductivity: 0.23, color: '浅琥珀色', total_acid: 24.0, sucrose: 2.2, reducing: 73.0, proline: 480, insoluble: 0.06, ash: 0.14 },
  ];
  
  const unqualifiedTest = { moisture: 21.5, hmf: 55.0, diastase: 5.0, ph: 4.8, conductivity: 0.35, color: '深琥珀色', total_acid: 35.0, sucrose: 6.5, reducing: 55.0, proline: 280, insoluble: 0.15, ash: 0.25 };
  
  let testIdx = 0;
  batches.forEach((b, i) => {
    if (b.status === 'qualified') {
      const t = qualifiedTests[testIdx % qualifiedTests.length];
      insertQualityTest.run(
        batchIds[i], `2024-${b.date.split('-')[1]}-${parseInt(b.date.split('-')[2]) + 3}`,
        t.moisture, t.hmf, t.diastase, t.ph, t.conductivity, t.color,
        t.total_acid, t.sucrose, t.reducing, t.proline, t.insoluble, t.ash,
        '李质检师', 'GB 14963-2011', 'qualified',
        '各项指标均符合国家标准'
      );
      testIdx++;
    } else if (b.status === 'unqualified') {
      insertQualityTest.run(
        batchIds[i], `2024-${b.date.split('-')[1]}-${parseInt(b.date.split('-')[2]) + 3}`,
        unqualifiedTest.moisture, unqualifiedTest.hmf, unqualifiedTest.diastase,
        unqualifiedTest.ph, unqualifiedTest.conductivity, unqualifiedTest.color,
        unqualifiedTest.total_acid, unqualifiedTest.sucrose, unqualifiedTest.reducing,
        unqualifiedTest.proline, unqualifiedTest.insoluble, unqualifiedTest.ash,
        '李质检师', 'GB 14963-2011', 'unqualified',
        '水分、HMF超标，淀粉酶活性不足'
      );
    }
  });
  
  console.log('✅ 质检数据初始化完成');
  
  console.log('\n🎉 演示数据初始化完成！');
  console.log('   - 3个蜂场');
  console.log('   - 30个蜂箱');
  console.log('   - 8个采蜜批次');
  console.log('   - 多个质检记录');
  console.log('   - 8款产品');
}

seedDemoData();
