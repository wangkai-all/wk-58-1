import React, { useState, useEffect } from 'react'
import {
  Table, Button, Modal, Form, Input, InputNumber, Select,
  DatePicker, message, Space, Popconfirm, Tag, Card, Image
} from 'antd'
import { PlusOutlined, DeleteOutlined, QrcodeOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { traceCodeApi, batchApi } from '../api'

const { Option } = Select

export default function TraceCode() {
  const [codes, setCodes] = useState([])
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  
  const [modalVisible, setModalVisible] = useState(false)
  const [form] = Form.useForm()
  
  const [batchList, setBatchList] = useState([])
  const [filterStatus, setFilterStatus] = useState('')

  useEffect(() => {
    loadCodes()
    loadBatchList()
  }, [])

  const loadCodes = async (p = 1, status = '') => {
    setLoading(true)
    try {
      const params = { page: p, pageSize: 10 }
      if (status) params.status = status
      const data = await traceCodeApi.list(params)
      setCodes(data.list)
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

  const handleGenerate = () => {
    form.resetFields()
    setModalVisible(true)
  }

  const handleSave = async (values) => {
    const data = {
      ...values,
      production_date: values.production_date?.format('YYYY-MM-DD') || null,
      expire_date: values.expire_date?.format('YYYY-MM-DD') || null
    }
    try {
      await traceCodeApi.create(data)
      message.success(`成功生成 ${values.quantity} 个溯源码`)
      setModalVisible(false)
      loadCodes(page, filterStatus)
    } catch (err) {
      message.error('生成失败')
    }
  }

  const handleDelete = async (id) => {
    try {
      await traceCodeApi.delete(id)
      message.success('删除成功')
      loadCodes(page, filterStatus)
    } catch (err) {
      message.error('删除失败')
    }
  }

  const columns = [
    { title: '溯源码', dataIndex: 'code', key: 'code', width: 180 },
    { title: '批次编号', dataIndex: 'batch_code', key: 'batch_code' },
    { title: '产品名称', dataIndex: 'product_name', key: 'product_name' },
    { title: '规格', dataIndex: 'specification', key: 'specification' },
    { title: '生产日期', dataIndex: 'production_date', key: 'production_date' },
    { title: '扫码次数', dataIndex: 'scan_count', key: 'scan_count', width: 100 },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const map = {
          active: { color: 'green', text: '可用' },
          used: { color: 'blue', text: '已使用' },
          expired: { color: 'default', text: '已过期' },
          inactive: { color: 'default', text: '停用' }
        }
        const s = map[status] || { color: 'default', text: status }
        return <Tag color={s.color}>{s.text}</Tag>
      }
    },
    {
      title: '二维码',
      key: 'qrcode',
      width: 80,
      render: (_, record) => (
        record.qr_code_url ? (
          <Image
            width={40}
            height={40}
            src={record.qr_code_url}
            preview={{ src: record.qr_code_url }}
          />
        ) : '-'
      )
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Space>
          <Popconfirm title="确定删除?" onConfirm={() => handleDelete(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  return (
    <div>
      <h2 className="page-title">溯源码管理</h2>

      <Card size="small" style={{ marginBottom: 16 }}>
        <Space>
          <span>状态筛选：</span>
          <Select
            style={{ width: 120 }}
            value={filterStatus || undefined}
            onChange={(v) => { setFilterStatus(v || ''); loadCodes(1, v || '') }}
            allowClear
            placeholder="全部"
          >
            <Option value="active">可用</Option>
            <Option value="used">已使用</Option>
            <Option value="expired">已过期</Option>
          </Select>
          <Button type="primary" icon={<PlusOutlined />} onClick={handleGenerate}>
            生成溯源码
          </Button>
        </Space>
      </Card>

      <Table
        columns={columns}
        dataSource={codes}
        rowKey="id"
        loading={loading}
        pagination={{ current: page, total, pageSize: 10, onChange: (p) => loadCodes(p, filterStatus) }}
      />

      <Modal
        title="生成溯源码"
        open={modalVisible}
        onCancel={() => setModalVisible(false)}
        footer={null}
        width={600}
      >
        <Form form={form} layout="vertical" onFinish={handleSave}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="batch_id" label="关联批次" rules={[{ required: true }]} style={{ flex: 1, minWidth: 200 }}>
              <Select placeholder="请选择批次" showSearch optionFilterProp="children">
                {batchList.map(b => (
                  <Option key={b.id} value={b.id}>{b.batch_code} - {b.honey_type} (剩余: {b.remaining_weight}{b.unit})</Option>
                ))}
              </Select>
            </Form.Item>
            <Form.Item name="quantity" label="生成数量" rules={[{ required: true }]} style={{ flex: 1, minWidth: 150 }}>
              <InputNumber style={{ width: '100%' }} min={1} max={1000} defaultValue={10} />
            </Form.Item>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="product_type" label="产品类型" style={{ flex: 1, minWidth: 150 }}>
              <Select>
                <Option value="raw_honey">原蜜</Option>
                <Option value="gift_box">礼盒</Option>
                <Option value="subscription">订阅</Option>
              </Select>
            </Form.Item>
            <Form.Item name="product_name" label="产品名称" rules={[{ required: true }]} style={{ flex: 1, minWidth: 200 }}>
              <Input placeholder="如：洋槐蜜 500g" />
            </Form.Item>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="specification" label="规格" style={{ flex: 1, minWidth: 150 }}>
              <Input placeholder="如：500g/瓶" />
            </Form.Item>
            <Form.Item name="net_content" label="净含量(g)" style={{ flex: 1, minWidth: 150 }}>
              <InputNumber style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px' }}>
            <Form.Item name="production_date" label="生产日期" style={{ flex: 1, minWidth: 180 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="expire_date" label="保质期至" style={{ flex: 1, minWidth: 180 }}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
          </div>
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setModalVisible(false)}>取消</Button>
              <Button type="primary" htmlType="submit" icon={<QrcodeOutlined />}>生成</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
