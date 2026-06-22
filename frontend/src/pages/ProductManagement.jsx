import React, { useState, useEffect } from 'react'
import {
  Table, Button, Modal, Form, Input, InputNumber, Select,
  message, Space, Popconfirm, Tag, Drawer, Descriptions, List
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons'
import { productApi, batchApi } from '../api'

const { TextArea } = Input
const { Option } = Select

export default function ProductManagement() {
  const [products, setProducts] = useState([])
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [filterType, setFilterType] = useState('')
  
  const [modalVisible, setModalVisible] = useState(false)
  const [batchModalVisible, setBatchModalVisible] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [detailVisible, setDetailVisible] = useState(false)
  const [detailData, setDetailData] = useState(null)
  
  const [form] = Form.useForm()
  const [batchForm] = Form.useForm()
  
  const [batchList, setBatchList] = useState([])

  useEffect(() => {
    loadProducts()
    loadBatchList()
  }, [])

  const loadProducts = async (p = 1, type = '') => {
    setLoading(true)
    try {
      const params = { page: p, pageSize: 10 }
      if (type) params.type = type
      const data = await productApi.list(params)
      setProducts(data.list)
      setTotal(data.total)
      setPage(p)
    } finally {
      setLoading(false)
    }
  }

  const loadBatchList = async () => {
    try {
      const data = await batchApi.allList()
      setBatchList(data)
    } catch (err) {
      console.error(err)
    }
  }

  const handleAdd = () => {
    setEditingItem(null)
    form.resetFields()
    setModalVisible(true)
  }

  const handleEdit = (record) => {
    setEditingItem(record)
    form.setFieldsValue(record)
    setModalVisible(true)
  }

  const handleSave = async (values) => {
    try {
      if (editingItem) {
        await productApi.update(editingItem.id, values)
        message.success('更新成功')
      } else {
        await productApi.create(values)
        message.success('创建成功')
      }
      setModalVisible(false)
      loadProducts(page, filterType)
    } catch (err) {
      message.error(editingItem ? '更新失败' : '创建失败')
    }
  }

  const handleDelete = async (id) => {
    try {
      await productApi.delete(id)
      message.success('删除成功')
      loadProducts(page, filterType)
    } catch (err) {
      message.error('删除失败')
    }
  }

  const handleView = async (record) => {
    const data = await productApi.detail(record.id)
    setDetailData(data)
    setDetailVisible(true)
  }

  const handleAddBatch = (record) => {
    setEditingItem(record)
    batchForm.resetFields()
    setBatchModalVisible(true)
  }

  const handleBatchSave = async (values) => {
    try {
      await productApi.addBatch(editingItem.id, values)
      message.success('批次关联成功')
      setBatchModalVisible(false)
      loadProducts(page, filterType)
    } catch (err) {
      message.error('关联失败')
    }
  }

  const typeMap = {
    raw_honey: { label: '原蜜', color: 'orange' },
    gift_box: { label: '礼盒', color: 'red' },
    subscription: { label: '订阅', color: 'purple' }
  }

  const columns = [
    { title: '产品名称', dataIndex: 'name', key: 'name' },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 100,
      render: (type) => {
        const t = typeMap[type] || { label: type, color: 'default' }
        return <Tag color={t.color}>{t.label}</Tag>
      }
    },
    { title: '分类', dataIndex: 'category', key: 'category', width: 80 },
    { title: '规格', dataIndex: 'specification', key: 'specification', width: 120 },
    { title: '售价(元)', dataIndex: 'price', key: 'price', width: 100,
      render: (v) => `¥${v.toFixed(2)}`
    },
    { title: '原价', dataIndex: 'original_price', key: 'original_price', width: 100,
      render: (v) => v ? `¥${v.toFixed(2)}` : '-'
    },
    { title: '库存', dataIndex: 'stock', key: 'stock', width: 80 },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => {
        const map = {
          on_sale: { color: 'green', text: '在售' },
          off_sale: { color: 'default', text: '下架' },
          sold_out: { color: 'orange', text: '售罄' }
        }
        const s = map[status] || { color: 'default', text: status }
        return <Tag color={s.color}>{s.text}</Tag>
      }
    },
    {
      title: '操作',
      key: 'actions',
      width: 220,
      render: (_, record) => (
        <Space size="small">
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleView(record)}>详情</Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>编辑</Button>
          <Button type="link" size="small" onClick={() => handleAddBatch(record)}>关联批次</Button>
          <Popconfirm title="确定删除?" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  return (
    <div>
      <h2 className="page-title">产品管理</h2>

      <div style={{ marginBottom: 16 }}>
        <Space>
          <span>类型筛选：</span>
          <Select
            style={{ width: 120 }}
            value={filterType || undefined}
            onChange={(v) => { setFilterType(v || ''); loadProducts(1, v || '') }}
            allowClear
            placeholder="全部"
          >
            <Option value="raw_honey">原蜜</Option>
            <Option value="gift_box">礼盒</Option>
            <Option value="subscription">订阅</Option>
          </Select>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
            新增产品
          </Button>
        </Space>
      </div>

      <Table
        columns={columns}
        dataSource={products}
        rowKey="id"
        loading={loading}
        pagination={{ current: page, total, pageSize: 10, onChange: (p) => loadProducts(p, filterType) }}
      />

      <Modal
        title={editingItem ? '编辑产品' : '新增产品'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={650}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="name" label="产品名称" rules={[{ required: true }]} style={{ flex: 2, minWidth: 250 }}>
              <Input placeholder="请输入产品名称" />
            </Form.Item>
            <Form.Item name="type" label="产品类型" rules={[{ required: true }]} style={{ flex: 1, minWidth: 150 }}>
              <Select>
                <Option value="raw_honey">原蜜</Option>
                <Option value="gift_box">礼盒</Option>
                <Option value="subscription">订阅</Option>
              </Select>
            </Form.Item>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="category" label="分类" style={{ flex: 1, minWidth: 120 }}>
              <Input placeholder="如：原蜜" />
            </Form.Item>
            <Form.Item name="specification" label="规格" style={{ flex: 1, minWidth: 120 }}>
              <Input placeholder="如：500g/瓶" />
            </Form.Item>
            <Form.Item name="net_content" label="净含量(g)" style={{ flex: 1, minWidth: 120 }}>
              <InputNumber style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="unit" label="单位" style={{ flex: 1, minWidth: 100 }}>
              <Input defaultValue="g" />
            </Form.Item>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="price" label="售价(元)" rules={[{ required: true }]} style={{ flex: 1, minWidth: 150 }}>
              <InputNumber style={{ width: '100%' }} step={1} min={0} />
            </Form.Item>
            <Form.Item name="original_price" label="原价(元)" style={{ flex: 1, minWidth: 150 }}>
              <InputNumber style={{ width: '100%' }} step={1} min={0} />
            </Form.Item>
            <Form.Item name="stock" label="库存" style={{ flex: 1, minWidth: 120 }}>
              <InputNumber style={{ width: '100%' }} min={0} />
            </Form.Item>
            <Form.Item name="status" label="状态" style={{ flex: 1, minWidth: 120 }}>
              <Select defaultValue="on_sale">
                <Option value="on_sale">在售</Option>
                <Option value="off_sale">下架</Option>
                <Option value="sold_out">售罄</Option>
              </Select>
            </Form.Item>
          </div>
          <Form.Item name="description" label="产品描述">
            <TextArea rows={3} placeholder="产品描述" />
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
        title="关联批次"
        open={batchModalVisible}
        onCancel={() => setBatchModalVisible(false)}
        footer={null}
        width={400}
      >
        <Form form={batchForm} layout="vertical" onFinish={handleBatchSave}>
          <Form.Item name="batch_id" label="选择批次" rules={[{ required: true }]}>
            <Select placeholder="请选择批次" showSearch optionFilterProp="children">
              {batchList.map(b => (
                <Option key={b.id} value={b.id}>{b.batch_code} - {b.honey_type} (剩余: {b.remaining_weight}{b.unit})</Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="quantity" label="关联数量" rules={[{ required: true }]}>
            <InputNumber style={{ width: '100%' }} min={1} />
          </Form.Item>
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setBatchModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit">关联</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title="产品详情"
        width={600}
        open={detailVisible}
        onClose={() => setDetailVisible(false)}
      >
        {detailData && (
          <div>
            <Descriptions title="基本信息" column={2} bordered size="small">
              <Descriptions.Item label="产品名称">{detailData.name}</Descriptions.Item>
              <Descriptions.Item label="类型">{typeMap[detailData.type]?.label || detailData.type}</Descriptions.Item>
              <Descriptions.Item label="分类">{detailData.category || '-'}</Descriptions.Item>
              <Descriptions.Item label="规格">{detailData.specification || '-'}</Descriptions.Item>
              <Descriptions.Item label="售价">¥{detailData.price.toFixed(2)}</Descriptions.Item>
              <Descriptions.Item label="原价">{detailData.original_price ? `¥${detailData.original_price.toFixed(2)}` : '-'}</Descriptions.Item>
              <Descriptions.Item label="净含量">{detailData.net_content || '-'} {detailData.unit}</Descriptions.Item>
              <Descriptions.Item label="库存">{detailData.stock}</Descriptions.Item>
              <Descriptions.Item label="状态">{detailData.status === 'on_sale' ? '在售' : '下架'}</Descriptions.Item>
              <Descriptions.Item label="创建时间">{detailData.created_at}</Descriptions.Item>
            </Descriptions>

            {detailData.description && (
              <div style={{ marginTop: 16 }}>
                <h4>产品描述</h4>
                <p style={{ color: '#4b5563' }}>{detailData.description}</p>
              </div>
            )}

            <div style={{ marginTop: 16 }}>
              <h4>关联批次</h4>
              <List
                size="small"
                dataSource={detailData.batches || []}
                renderItem={item => (
                  <List.Item key={item.id}>
                    <List.Item.Meta
                      title={item.batch_code}
                      description={`${item.honey_type} | 蜜源: ${item.plant_source || '-'} | 剩余: ${item.remaining_weight}${item.unit}`}
                    />
                    <Tag>关联{item.quantity}件</Tag>
                  </List.Item>
                )}
              />
            </div>
          </div>
        )}
      </Drawer>
    </div>
  )
}
