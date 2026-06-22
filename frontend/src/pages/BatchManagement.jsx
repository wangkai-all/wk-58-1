import React, { useState, useEffect } from 'react'
import {
  Table, Button, Modal, Form, Input, InputNumber, Select,
  DatePicker, message, Space, Popconfirm, Tag, Drawer,
  Descriptions, List, Progress, Card
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined, InboxOutlined, ExportOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { batchApi, farmApi, hiveApi } from '../api'

const { TextArea } = Input
const { Option } = Select

export default function BatchManagement() {
  const [batches, setBatches] = useState([])
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  
  const [modalVisible, setModalVisible] = useState(false)
  const [stockModalVisible, setStockModalVisible] = useState(false)
  const [stockType, setStockType] = useState('add')
  const [editingItem, setEditingItem] = useState(null)
  const [detailVisible, setDetailVisible] = useState(false)
  const [detailData, setDetailData] = useState(null)
  
  const [form] = Form.useForm()
  const [stockForm] = Form.useForm()
  
  const [farmList, setFarmList] = useState([])
  const [hiveList, setHiveList] = useState([])
  const [selectedHives, setSelectedHives] = useState([])

  useEffect(() => {
    loadBatches()
    loadFarmList()
  }, [])

  const loadBatches = async (p = 1) => {
    setLoading(true)
    try {
      const data = await batchApi.list({ page: p, pageSize: 10 })
      setBatches(data.list)
      setTotal(data.total)
      setPage(p)
    } finally {
      setLoading(false)
    }
  }

  const loadFarmList = async () => {
    try {
      const data = await farmApi.allList()
      setFarmList(data)
    } catch (err) {
      console.error(err)
    }
  }

  const handleFarmChange = async (farmId) => {
    if (farmId) {
      const data = await hiveApi.farmList(farmId)
      setHiveList(data)
    } else {
      setHiveList([])
    }
  }

  const handleAdd = () => {
    setEditingItem(null)
    setSelectedHives([])
    form.resetFields()
    setModalVisible(true)
  }

  const handleEdit = (record) => {
    setEditingItem(record)
    form.setFieldsValue({
      ...record,
      harvest_date: dayjs(record.harvest_date)
    })
    setModalVisible(true)
  }

  const handleSave = async (values) => {
    const data = {
      ...values,
      harvest_date: values.harvest_date.format('YYYY-MM-DD'),
      hive_ids: selectedHives
    }
    try {
      if (editingItem) {
        await batchApi.update(editingItem.id, data)
        message.success('更新成功')
      } else {
        await batchApi.create(data)
        message.success('创建成功')
      }
      setModalVisible(false)
      loadBatches(page)
    } catch (err) {
      message.error(editingItem ? '更新失败' : '创建失败')
    }
  }

  const handleDelete = async (id) => {
    try {
      await batchApi.delete(id)
      message.success('删除成功')
      loadBatches(page)
    } catch (err) {
      message.error('删除失败')
    }
  }

  const handleView = async (record) => {
    const data = await batchApi.detail(record.id)
    setDetailData(data)
    setDetailVisible(true)
  }

  const handleAddStock = (record) => {
    setEditingItem(record)
    setStockType('add')
    stockForm.resetFields()
    setStockModalVisible(true)
  }

  const handleDeductStock = (record) => {
    setEditingItem(record)
    setStockType('deduct')
    stockForm.resetFields()
    setStockModalVisible(true)
  }

  const handleStockSave = async (values) => {
    try {
      if (stockType === 'add') {
        await batchApi.addStock(editingItem.id, values)
        message.success('入库成功')
      } else {
        await batchApi.deductStock(editingItem.id, values)
        message.success('扣减成功')
      }
      setStockModalVisible(false)
      loadBatches(page)
      if (detailData && detailData.id === editingItem.id) {
        const data = await batchApi.detail(editingItem.id)
        setDetailData(data)
      }
    } catch (err) {
      message.error('操作失败')
    }
  }

  const columns = [
    { title: '批次编号', dataIndex: 'batch_code', key: 'batch_code' },
    { title: '蜂场', dataIndex: 'farm_name', key: 'farm_name' },
    { title: '蜂蜜类型', dataIndex: 'honey_type', key: 'honey_type' },
    { title: '蜜源植物', dataIndex: 'plant_source', key: 'plant_source' },
    { title: '采蜜日期', dataIndex: 'harvest_date', key: 'harvest_date' },
    { title: '总产量', dataIndex: 'total_weight', key: 'total_weight',
      render: (v, r) => `${v}${r.unit || 'kg'}`
    },
    { title: '剩余库存', dataIndex: 'remaining_weight', key: 'remaining_weight',
      render: (v, r) => {
        const percent = r.total_weight > 0 ? Math.round((v / r.total_weight) * 100) : 0
        return (
          <Space direction="vertical" size={0}>
            <span>{v}{r.unit || 'kg'}</span>
            <Progress percent={percent} size="small" style={{ width: 100 }} />
          </Space>
        )
      }
    },
    {
      title: '质检状态',
      key: 'quality',
      render: (_, record) => {
        const statusMap = {
          pending: { color: 'default', text: '待检测' },
          qualified: { color: 'green', text: '合格' },
          unqualified: { color: 'red', text: '不合格' }
        }
        const s = statusMap[record.status] || { color: 'default', text: record.status }
        return <Tag color={s.color}>{s.text}</Tag>
      }
    },
    {
      title: '操作',
      key: 'actions',
      width: 280,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleView(record)}>详情</Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>编辑</Button>
          <Button type="link" size="small" icon={<InboxOutlined />} onClick={() => handleAddStock(record)}>入库</Button>
          <Button type="link" size="small" icon={<ExportOutlined />} onClick={() => handleDeductStock(record)}>出库</Button>
          <Popconfirm title="确定删除?" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  return (
    <div>
      <h2 className="page-title">批次管理</h2>

      <div style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          新增批次
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={batches}
        rowKey="id"
        loading={loading}
        pagination={{ current: page, total, pageSize: 10, onChange: loadBatches }}
      />

      <Modal
        title={editingItem ? '编辑批次' : '新增批次'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={700}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="farm_id" label="蜂场" rules={[{ required: true }]} style={{ flex: 1, minWidth: 200 }}>
              <Select placeholder="请选择蜂场" onChange={handleFarmChange}>
                {farmList.map(f => (
                  <Option key={f.id} value={f.id}>{f.name}</Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item name="harvest_date" label="采蜜日期" rules={[{ required: true }]} style={{ flex: 1, minWidth: 200 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="honey_type" label="蜂蜜类型" rules={[{ required: true }]} style={{ flex: 1, minWidth: 200 }}>
              <Select placeholder="请选择">
                <Option value="洋槐蜜">洋槐蜜</Option>
                <Option value="荆条蜜">荆条蜜</Option>
                <Option value="椴树蜜">椴树蜜</Option>
                <Option value="枣花蜜">枣花蜜</Option>
                <Option value="油菜花蜜">油菜花蜜</Option>
                <Option value="荔枝蜜">荔枝蜜</Option>
                <Option value="龙眼蜜">龙眼蜜</Option>
                <Option value="枇杷蜜">枇杷蜜</Option>
                <Option value="百花蜜">百花蜜</Option>
              </Select>
            </Form.Item>
            <Form.Item name="plant_source" label="蜜源植物" style={{ flex: 1, minWidth: 200 }}>
              <Input placeholder="如：洋槐、荆条" />
            </Form.Item>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="total_weight" label="总产量(kg)" rules={[{ required: true }]} style={{ flex: 1, minWidth: 200 }}>
              <InputNumber style={{ width: '100%' }} step={0.1} min={0} />
            </Form.Item>
            <Form.Item name="beekeeper" label="采蜜人" style={{ flex: 1, minWidth: 200 }}>
              <Input placeholder="采蜜人姓名" />
            </Form.Item>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="temperature" label="采集温度(℃)" style={{ flex: 1, minWidth: 150 }}>
              <InputNumber style={{ width: '100%' }} step={0.5} />
            </Form.Item>
            <Form.Item name="humidity" label="湿度(%)" style={{ flex: 1, minWidth: 150 }}>
              <InputNumber style={{ width: '100%' }} step={1} min={0} max={100} />
            </Form.Item>
            <Form.Item name="harvest_method" label="采蜜方式" style={{ flex: 1, minWidth: 150 }}>
              <Select>
                <Option value="摇蜜">摇蜜</Option>
                <Option value="压榨">压榨</Option>
                <Option value="切割">切割巢蜜</Option>
              </Select>
            </Form.Item>
          </div>
          <Form.Item name="hive_ids" label="关联蜂箱">
            <Select
              mode="multiple"
              placeholder="选择参与采蜜的蜂箱"
              value={selectedHives}
              onChange={setSelectedHives}
              style={{ width: '100%' }}
            >
              {hiveList.map(h => (
                <Option key={h.id} value={h.id}>{h.hive_code} - {h.bee_species}</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="notes" label="备注">
            <TextArea rows={3} placeholder="备注信息" />
          </Form.Item>
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">保存</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={stockType === 'add' ? '库存入库' : '库存扣减'}
        open={stockModalVisible}
        onCancel={() => setStockModalVisible(false)}
        footer={null}
        width={400}
      >
        {editingItem && (
          <div style={{ marginBottom: 16 }}>
            <p>批次：<strong>{editingItem.batch_code}</strong></p>
            <p>当前库存：<strong>{editingItem.remaining_weight} {editingItem.unit || 'kg'}</strong></p>
          </div>
        )}
        <Form form={stockForm} layout="vertical" onFinish={handleStockSave}>
          <Form.Item name="weight" label={`${stockType === 'add' ? '入库' : '扣减'}重量(kg)`} rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} step={0.1} min={0} />
          </Form.Item>
          <Form.Item name="remark" label="备注">
            <TextArea rows={2} placeholder="备注信息" />
          </Form.Item>
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setStockModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">确认</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title="批次详情"
        width={700}
        open={detailVisible}
        onClose={() => setDetailVisible(false)}
      >
        {detailData && (
          <div>
            <Descriptions title="基本信息" column={2} bordered size="small">
              <Descriptions.Item label="批次编号">{detailData.batch_code}</Descriptions.Item>
              <Descriptions.Item label="所属蜂场">{detailData.farm_name}</Descriptions.Item>
              <Descriptions.Item label="蜂蜜类型">{detailData.honey_type}</Descriptions.Item>
              <Descriptions.Item label="蜜源植物">{detailData.plant_source || '-'}</Descriptions.Item>
              <Descriptions.Item label="采蜜日期">{detailData.harvest_date}</Descriptions.Item>
              <Descriptions.Item label="采蜜人">{detailData.beekeeper || '-'}</Descriptions.Item>
              <Descriptions.Item label="总产量">{detailData.total_weight} {detailData.unit || 'kg'}</Descriptions.Item>
              <Descriptions.Item label="剩余库存">{detailData.remaining_weight} {detailData.unit || 'kg'}</Descriptions.Item>
              <Descriptions.Item label="采蜜方式">{detailData.harvest_method || '-'}</Descriptions.Item>
              <Descriptions.Item label="采集环境">{detailData.temperature || '-'}℃ / {detailData.humidity || '-'}%</Descriptions.Item>
              <Descriptions.Item label="状态">
                <Tag color={detailData.status === 'qualified' ? 'green' : detailData.status === 'unqualified' ? 'red' : 'default'}>
                  {detailData.status === 'qualified' ? '合格' : detailData.status === 'unqualified' ? '不合格' : '待检测'}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="备注">{detailData.notes || '-'}</Descriptions.Item>
            </Descriptions>

            <Card title="关联蜂箱" size="small" style={{ marginTop: 16 }}>
              <List
                size="small"
                dataSource={detailData.hives || []}
                renderItem={item => (
                  <List.Item key={item.id}>
                    <List.Item.Meta
                      title={item.hive_code}
                      description={`${item.bee_species} | ${item.status === 'active' ? '活跃' : '停用'}`}
                    />
                  </List.Item>
                )}
              />
            </Card>

            {detailData.quality_result && (
              <Card title="质检信息" size="small" style={{ marginTop: 16 }}>
                <Descriptions column={2} size="small">
                  <Descriptions.Item label="检测日期">{detailData.quality_test_date || '-'}</Descriptions.Item>
                  <Descriptions.Item label="检测结果">
                    <Tag color={detailData.quality_result === 'qualified' ? 'green' : 'red'}>
                      {detailData.quality_result === 'qualified' ? '合格' : '不合格'}
                    </Tag>
                  </Descriptions.Item>
                  <Descriptions.Item label="水分">{detailData.moisture_content || '-'}%</Descriptions.Item>
                  <Descriptions.Item label="HMF">{detailData.hmf || '-'}mg/kg</Descriptions.Item>
                  <Descriptions.Item label="淀粉酶活性">{detailData.diastase_activity || '-'}</Descriptions.Item>
                  <Descriptions.Item label="pH值">{detailData.ph_value || '-'}</Descriptions.Item>
                </Descriptions>
              </Card>
            )}

            <Card title="库存变动记录" size="small" style={{ marginTop: 16 }}>
              <List
                size="small"
                dataSource={(detailData.inventory_logs || []).slice(0, 10)}
                renderItem={item => (
                  <List.Item key={item.id}>
                    <List.Item.Meta
                      title={`${item.change_type === 'in' ? '+' : item.change_type === 'out' ? '-' : ''}${Math.abs(item.change_weight)} kg`}
                      description={`${item.created_at} | ${item.remark || ''} | 剩余: ${item.remaining_weight}kg`}
                    />
                    <Tag color={item.change_type === 'in' ? 'green' : 'red'}>
                      {item.change_type === 'in' ? '入库' : item.change_type === 'out' ? '出库' : item.change_type}
                    </Tag>
                  </List.Item>
                )}
              />
            </Card>

            {detailData.trace_codes && detailData.trace_codes.length > 0 && (
              <Card title="溯源码列表" size="small" style={{ marginTop: 16 }}>
                <List
                  size="small"
                  dataSource={detailData.trace_codes.slice(0, 5)}
                  renderItem={item => (
                    <List.Item key={item.id}>
                      <List.Item.Meta
                        title={item.code}
                        description={`${item.product_name || '-'} | 扫码${item.scan_count}次`}
                      />
                      <Tag color={item.status === 'active' ? 'green' : 'default'}>
                        {item.status === 'active' ? '可用' : '已使用'}
                      </Tag>
                    </List.Item>
                  )}
                />
              </Card>
            )}
          </div>
        )}
      </Drawer>
    </div>
  )
}
