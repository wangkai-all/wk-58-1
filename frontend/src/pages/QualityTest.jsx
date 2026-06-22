import React, { useState, useEffect } from 'react'
import {
  Table, Button, Modal, Form, Input, InputNumber, Select,
  DatePicker, message, Space, Popconfirm, Tag, Drawer, Descriptions
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { qualityTestApi, batchApi } from '../api'

const { TextArea } = Input
const { Option } = Select

export default function QualityTest() {
  const [tests, setTests] = useState([])
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  
  const [modalVisible, setModalVisible] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [detailVisible, setDetailVisible] = useState(false)
  const [detailData, setDetailData] = useState(null)
  
  const [form] = Form.useForm()
  
  const [batchList, setBatchList] = useState([])

  useEffect(() => {
    loadTests()
    loadBatchList()
  }, [])

  const loadTests = async (p = 1) => {
    setLoading(true)
    try {
      const data = await qualityTestApi.list({ page: p, pageSize: 10 })
      setTests(data.list)
      setTotal(data.total)
      setPage(p)
    } finally {
      setLoading(false)
    }
  }

  const loadBatchList = async () => {
    try {
      const data = await batchApi.list({ pageSize: 100 })
      setBatchList(data.list)
    } catch (err) {
      console.error(err)
    }
  }

  const handleAdd = () => {
    setEditingItem(null)
    form.resetFields()
    form.setFieldsValue({
      test_standard: 'GB 14963-2011',
      result: 'pending'
    })
    setModalVisible(true)
  }

  const handleEdit = (record) => {
    setEditingItem(record)
    form.setFieldsValue({
      ...record,
      test_date: dayjs(record.test_date)
    })
    setModalVisible(true)
  }

  const handleSave = async (values) => {
    const data = {
      ...values,
      test_date: values.test_date.format('YYYY-MM-DD')
    }
    try {
      if (editingItem) {
        await qualityTestApi.update(editingItem.id, data)
        message.success('更新成功')
      } else {
        await qualityTestApi.create(data)
        message.success('创建成功')
      }
      setModalVisible(false)
      loadTests(page)
    } catch (err) {
      message.error(editingItem ? '更新失败' : '创建失败')
    }
  }

  const handleDelete = async (id) => {
    try {
      await qualityTestApi.delete(id)
      message.success('删除成功')
      loadTests(page)
    } catch (err) {
      message.error('删除失败')
    }
  }

  const handleView = async (record) => {
    const data = await qualityTestApi.detail(record.id)
    setDetailData(data)
    setDetailVisible(true)
  }

  const isQualified = (record) => {
    let ok = true
    if (record.moisture_content !== null && record.moisture_content !== undefined && record.moisture_content > 20) ok = false
    if (record.hmf !== null && record.hmf !== undefined && record.hmf > 40) ok = false
    if (record.diastase_activity !== null && record.diastase_activity !== undefined && record.diastase_activity < 8) ok = false
    if (record.sucrose !== null && record.sucrose !== undefined && record.sucrose > 5) ok = false
    if (record.reducing_sugar !== null && record.reducing_sugar !== undefined && record.reducing_sugar < 60) ok = false
    return ok
  }

  const columns = [
    { title: '批次编号', dataIndex: 'batch_code', key: 'batch_code' },
    { title: '蜂蜜类型', dataIndex: 'honey_type', key: 'honey_type' },
    { title: '检测日期', dataIndex: 'test_date', key: 'test_date' },
    { title: '水分(%)', dataIndex: 'moisture_content', key: 'moisture_content',
      render: (v) => v || '-'
    },
    { title: 'HMF(mg/kg)', dataIndex: 'hmf', key: 'hmf',
      render: (v) => v || '-'
    },
    { title: '淀粉酶活性', dataIndex: 'diastase_activity', key: 'diastase_activity',
      render: (v) => v || '-'
    },
    {
      title: '检测结果',
      dataIndex: 'result',
      key: 'result',
      render: (result, record) => {
        const statusMap = {
          pending: { color: 'default', text: '待判定' },
          qualified: { color: 'green', text: '合格' },
          unqualified: { color: 'red', text: '不合格' }
        }
        const s = statusMap[result] || { color: 'default', text: result }
        return <Tag color={s.color}>{s.text}</Tag>
      }
    },
    { title: '检测人', dataIndex: 'tested_by', key: 'tested_by' },
    {
      title: '操作',
      key: 'actions',
      width: 180,
      render: (_, record) => (
        <Space>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleView(record)}>详情</Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEdit(record)}>编辑</Button>
          <Popconfirm title="确定删除?" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  const qualityItems = [
    { key: 'moisture_content', label: '水分含量', unit: '%', standard: '≤20%', compare: (v) => v <= 20 },
    { key: 'hmf', label: '羟甲基糠醛(HMF)', unit: 'mg/kg', standard: '≤40mg/kg', compare: (v) => v <= 40 },
    { key: 'diastase_activity', label: '淀粉酶活性', unit: '', standard: '≥8', compare: (v) => v >= 8 },
    { key: 'sucrose', label: '蔗糖含量', unit: 'g/100g', standard: '≤5g/100g', compare: (v) => v <= 5 },
    { key: 'reducing_sugar', label: '还原糖含量', unit: 'g/100g', standard: '≥60g/100g', compare: (v) => v >= 60 },
    { key: 'ph_value', label: 'pH值', unit: '', standard: '-', compare: () => true },
    { key: 'conductivity', label: '电导率', unit: 'mS/cm', standard: '-', compare: () => true },
    { key: 'total_acid', label: '总酸', unit: 'meq/kg', standard: '-', compare: () => true },
    { key: 'proline', label: '脯氨酸', unit: 'mg/kg', standard: '-', compare: () => true },
    { key: 'water_insoluble_matter', label: '水不溶物', unit: '%', standard: '-', compare: () => true },
    { key: 'ash_content', label: '灰分', unit: '%', standard: '-', compare: () => true }
  ]

  return (
    <div>
      <h2 className="page-title">质检管理</h2>

      <div style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>
          新增质检
        </Button>
      </div>

      <Table
        columns={columns}
        dataSource={tests}
        rowKey="id"
        loading={loading}
        pagination={{ current: page, total, pageSize: 10, onChange: loadTests }}
      />

      <Modal
        title={editingItem ? '编辑质检' : '新增质检'}
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={800}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="batch_id" label="批次" rules={[{ required: true }]} style={{ flex: 1, minWidth: 200 }}>
              <Select placeholder="请选择批次" showSearch optionFilterProp="children">
                {batchList.map(b => (
                  <Option key={b.id} value={b.id}>{b.batch_code} - {b.honey_type}</Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item name="test_date" label="检测日期" rules={[{ required: true }]} style={{ flex: 1, minWidth: 200 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="tested_by" label="检测人" style={{ flex: 1, minWidth: 150 }}>
              <Input />
            </Form.Item>
            <Form.Item name="test_standard" label="检测标准" style={{ flex: 1, minWidth: 200 }}>
              <Input placeholder="如：GB 14963-2011" />
            </Form.Item>
            <Form.Item name="result" label="检测结果" style={{ flex: 1, minWidth: 150 }}>
              <Select>
                <Option value="pending">待判定</Option>
                <Option value="qualified">合格</Option>
                <Option value="unqualified">不合格</Option>
              </Select>
            </Form.Item>
          </div>

          <h4 style={{ marginTop: 8, marginBottom: 12 }}>理化指标</h4>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="moisture_content" label="水分(%)" style={{ flex: 1, minWidth: 120 }}>
              <InputNumber style={{ width: '100%' }} step={0.1} />
            </Form.Item>
            <Form.Item name="hmf" label="HMF(mg/kg)" style={{ flex: 1, minWidth: 120 }}>
              <InputNumber style={{ width: '100%' }} step={0.1} />
            </Form.Item>
            <Form.Item name="diastase_activity" label="淀粉酶活性" style={{ flex: 1, minWidth: 120 }}>
              <InputNumber style={{ width: '100%' }} step={0.5} />
            </Form.Item>
            <Form.Item name="ph_value" label="pH值" style={{ flex: 1, minWidth: 120 }}>
              <InputNumber style={{ width: '100%' }} step={0.1} />
            </Form.Item>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="conductivity" label="电导率(mS/cm)" style={{ flex: 1, minWidth: 120 }}>
              <InputNumber style={{ width: '100%' }} step={0.01} />
            </Form.Item>
            <Form.Item name="color" label="色泽" style={{ flex: 1, minWidth: 120 }}>
              <Input placeholder="如：水白色" />
            </Form.Item>
            <Form.Item name="total_acid" label="总酸(meq/kg)" style={{ flex: 1, minWidth: 120 }}>
              <InputNumber style={{ width: '100%' }} step={0.5} />
            </Form.Item>
            <Form.Item name="sucrose" label="蔗糖(g/100g)" style={{ flex: 1, minWidth: 120 }}>
              <InputNumber style={{ width: '100%' }} step={0.1} />
            </Form.Item>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="reducing_sugar" label="还原糖(g/100g)" style={{ flex: 1, minWidth: 140 }}>
              <InputNumber style={{ width: '100%' }} step={0.1} />
            </Form.Item>
            <Form.Item name="proline" label="脯氨酸(mg/kg)" style={{ flex: 1, minWidth: 140 }}>
              <InputNumber style={{ width: '100%' }} step={1} />
            </Form.Item>
            <Form.Item name="water_insoluble_matter" label="水不溶物(%)" style={{ flex: 1, minWidth: 140 }}>
              <InputNumber style={{ width: '100%' }} step={0.01} />
            </Form.Item>
            <Form.Item name="ash_content" label="灰分(%)" style={{ flex: 1, minWidth: 140 }}>
              <InputNumber style={{ width: '100%' }} step={0.01} />
            </Form.Item>
          </div>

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

      <Drawer
        title="质检详情"
        width={600}
        open={detailVisible}
        onClose={() => setDetailVisible(false)}
      >
        {detailData && (
          <div>
            <Descriptions title="基本信息" column={2} bordered size="small">
              <Descriptions.Item label="批次编号">{detailData.batch_code}</Descriptions.Item>
              <Descriptions.Item label="蜂蜜类型">{detailData.honey_type}</Descriptions.Item>
              <Descriptions.Item label="检测日期">{detailData.test_date}</Descriptions.Item>
              <Descriptions.Item label="检测人">{detailData.tested_by || '-'}</Descriptions.Item>
              <Descriptions.Item label="检测标准">{detailData.test_standard || '-'}</Descriptions.Item>
              <Descriptions.Item label="检测结果">
                <Tag color={detailData.result === 'qualified' ? 'green' : detailData.result === 'unqualified' ? 'red' : 'default'}>
                  {detailData.result === 'qualified' ? '合格' : detailData.result === 'unqualified' ? '不合格' : '待判定'}
                </Tag>
              </Descriptions.Item>
            </Descriptions>

            <h4 style={{ marginTop: 16, marginBottom: 8 }}>理化指标</h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {qualityItems.map(item => {
                const value = detailData[item.key]
                const isOk = value !== null && value !== undefined ? item.compare(value) : null
                return (
                  <div key={item.key} style={{
                    flex: '1 1 45%',
                    padding: '8px 12px',
                    border: '1px solid #e5e7eb',
                    borderRadius: 4,
                    background: isOk === true ? '#f0fdf4' : isOk === false ? '#fef2f2' : '#f9fafb'
                  }}>
                    <div style={{ fontSize: 12, color: '#6b7280' }}>{item.label}</div>
                    <div style={{ fontSize: 16, fontWeight: 600, color: isOk === true ? '#10b981' : isOk === false ? '#ef4444' : '#1f2937' }}>
                      {value !== null && value !== undefined ? `${value} ${item.unit}` : '-'}
                    </div>
                    <div style={{ fontSize: 11, color: '#9ca3af' }}>标准：{item.standard}</div>
                  </div>
                )
              })}
            </div>

            {detailData.notes && (
              <div style={{ marginTop: 16 }}>
                <h4>备注</h4>
                <p style={{ color: '#4b5563' }}>{detailData.notes}</p>
              </div>
            )}
          </div>
        )}
      </Drawer>
    </div>
  )
}
