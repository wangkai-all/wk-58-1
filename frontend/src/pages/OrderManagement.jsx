import React, { useState, useEffect } from 'react'
import {
  Table, Button, Modal, Form, Input, Select,
  message, Space, Popconfirm, Tag, Drawer, Descriptions, List, Card
} from 'antd'
import { EyeOutlined, CheckCircleOutlined, CloseCircleOutlined } from '@ant-design/icons'
import { orderApi, productApi, traceCodeApi } from '../api'

const { Option } = Select

export default function OrderManagement() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [filterStatus, setFilterStatus] = useState('')
  const [filterType, setFilterType] = useState('')
  
  const [detailVisible, setDetailVisible] = useState(false)
  const [detailData, setDetailData] = useState(null)
  
  const [traceModalVisible, setTraceModalVisible] = useState(false)
  const [currentOrderItem, setCurrentOrderItem] = useState(null)
  const [traceCodeList, setTraceCodeList] = useState([])
  const [selectedTraceCode, setSelectedTraceCode] = useState(null)

  useEffect(() => {
    loadOrders()
  }, [])

  const loadOrders = async (p = 1, status = '', type = '') => {
    setLoading(true)
    try {
      const params = { page: p, pageSize: 10 }
      if (status) params.status = status
      if (type) params.order_type = type
      const data = await orderApi.list(params)
      setOrders(data.list)
      setTotal(data.total)
      setPage(p)
    } finally {
      setLoading(false)
    }
  }

  const handleView = async (record) => {
    const data = await orderApi.detail(record.id)
    setDetailData(data)
    setDetailVisible(true)
  }

  const handleUpdateStatus = async (id, status) => {
    try {
      await orderApi.updateStatus(id, status)
      message.success('状态更新成功')
      loadOrders(page, filterStatus, filterType)
      if (detailData && detailData.id === id) {
        const data = await orderApi.detail(id)
        setDetailData(data)
      }
    } catch (err) {
      message.error('更新失败')
    }
  }

  const handleAssignTraceCode = async (item) => {
    setCurrentOrderItem(item)
    setSelectedTraceCode(null)
    const data = await traceCodeApi.list({ status: 'active', pageSize: 100 })
    setTraceCodeList(data.list)
    setTraceModalVisible(true)
  }

  const handleTraceCodeSave = async () => {
    if (!selectedTraceCode || !currentOrderItem) {
      message.error('请选择溯源码')
      return
    }
    try {
      await orderApi.assignTraceCode(detailData.id, {
        order_item_id: currentOrderItem.id,
        trace_code_id: selectedTraceCode
      })
      message.success('溯源码绑定成功')
      setTraceModalVisible(false)
      const data = await orderApi.detail(detailData.id)
      setDetailData(data)
    } catch (err) {
      message.error('绑定失败')
    }
  }

  const statusMap = {
    pending: { color: 'default', text: '待付款' },
    paid: { color: 'blue', text: '已付款' },
    shipped: { color: 'orange', text: '已发货' },
    completed: { color: 'green', text: '已完成' },
    cancelled: { color: 'red', text: '已取消' },
    refunded: { color: 'purple', text: '已退款' }
  }

  const typeMap = {
    normal: '普通订单',
    subscription: '订阅订单'
  }

  const columns = [
    { title: '订单号', dataIndex: 'order_no', key: 'order_no', width: 180 },
    { title: '客户', dataIndex: 'customer_name', key: 'customer_name', width: 100 },
    { title: '联系电话', dataIndex: 'customer_phone', key: 'customer_phone', width: 120 },
    {
      title: '订单类型',
      dataIndex: 'order_type',
      key: 'order_type',
      width: 100,
      render: (type) => typeMap[type] || type
    },
    { title: '金额', dataIndex: 'total_amount', key: 'total_amount', width: 100,
      render: (v) => `¥${v.toFixed(2)}`
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      width: 100,
      render: (status) => {
        const s = statusMap[status] || { color: 'default', text: status }
        return <Tag color={s.color}>{s.text}</Tag>
      }
    },
    { title: '下单时间', dataIndex: 'created_at', key: 'created_at', width: 160 },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleView(record)}>详情</Button>
        </Space>
      )
    }
  ]

  return (
    <div>
      <h2 className="page-title">订单管理</h2>

      <div style={{ marginBottom: 16 }}>
        <Space>
          <span>状态筛选：</span>
          <Select
            style={{ width: 120 }}
            value={filterStatus || undefined}
            onChange={(v) => { setFilterStatus(v || ''); loadOrders(1, v || '', filterType) }}
            allowClear
            placeholder="全部"
          >
            <Option value="pending">待付款</Option>
            <Option value="paid">已付款</Option>
            <Option value="shipped">已发货</Option>
            <Option value="completed">已完成</Option>
            <Option value="cancelled">已取消</Option>
          </Select>
          <span>类型筛选：</span>
          <Select
            style={{ width: 120 }}
            value={filterType || undefined}
            onChange={(v) => { setFilterType(v || ''); loadOrders(1, filterStatus, v || '') }}
            allowClear
            placeholder="全部"
          >
            <Option value="normal">普通订单</Option>
            <Option value="subscription">订阅订单</Option>
          </Select>
        </Space>
      </div>

      <Table
        columns={columns}
        dataSource={orders}
        rowKey="id"
        loading={loading}
        pagination={{ current: page, total, pageSize: 10, onChange: (p) => loadOrders(p, filterStatus, filterType) }}
      />

      <Drawer
        title="订单详情"
        width={600}
        open={detailVisible}
        onClose={() => setDetailVisible(false)}
      >
        {detailData && (
          <div>
            <Descriptions title="订单信息" column={2} bordered size="small">
              <Descriptions.Item label="订单号">{detailData.order_no}</Descriptions.Item>
              <Descriptions.Item label="订单类型">{typeMap[detailData.order_type] || detailData.order_type}</Descriptions.Item>
              <Descriptions.Item label="客户姓名">{detailData.customer_name || '-'}</Descriptions.Item>
              <Descriptions.Item label="联系电话">{detailData.customer_phone || '-'}</Descriptions.Item>
              <Descriptions.Item label="收货地址">{detailData.customer_address || '-'}</Descriptions.Item>
              <Descriptions.Item label="订单金额">¥{detailData.total_amount.toFixed(2)}</Descriptions.Item>
              <Descriptions.Item label="订单状态">
                <Tag color={statusMap[detailData.status]?.color || 'default'}>
                  {statusMap[detailData.status]?.text || detailData.status}
                </Tag>
              </Descriptions.Item>
              <Descriptions.Item label="下单时间">{detailData.created_at}</Descriptions.Item>
              {detailData.subscription_plan && (
                <Descriptions.Item label="订阅套餐">{detailData.subscription_plan}</Descriptions.Item>
              )}
              {detailData.subscription_months && (
                <Descriptions.Item label="订阅时长">{detailData.subscription_months}个月</Descriptions.Item>
              )}
            </Descriptions>

            {detailData.remark && (
              <div style={{ marginTop: 12 }}>
                <h4>备注</h4>
                <p style={{ color: '#4b5563' }}>{detailData.remark}</p>
              </div>
            )}

            <Card title="订单商品" size="small" style={{ marginTop: 16 }}>
              <List
                dataSource={detailData.items || []}
                renderItem={item => (
                  <List.Item key={item.id}>
                    <List.Item.Meta
                      title={item.product_name}
                      description={
                        <Space>
                          <span>数量: {item.quantity}</span>
                          <span>单价: ¥{item.unit_price.toFixed(2)}</span>
                          <span>小计: ¥{item.subtotal.toFixed(2)}</span>
                          {item.trace_code && <Tag color="green">溯源码: {item.trace_code}</Tag>}
                        </Space>
                      }
                    />
                    {detailData.status === 'paid' && !item.trace_code && (
                      <Button size="small" type="primary" onClick={() => handleAssignTraceCode(item)}>
                        绑定溯源码
                      </Button>
                    )}
                  </List.Item>
                )}
              />
            </Card>

            <Card title="订单操作" size="small" style={{ marginTop: 16 }}>
              <Space wrap>
                {detailData.status === 'pending' && (
                  <>
                    <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => handleUpdateStatus(detailData.id, 'paid')}>
                      标记已付款
                    </Button>
                    <Button danger icon={<CloseCircleOutlined />} onClick={() => handleUpdateStatus(detailData.id, 'cancelled')}>
                      取消订单
                    </Button>
                  </>
                )}
                {detailData.status === 'paid' && (
                  <Button type="primary" onClick={() => handleUpdateStatus(detailData.id, 'shipped')}>
                    标记已发货
                  </Button>
                )}
                {detailData.status === 'shipped' && (
                  <Button type="primary" onClick={() => handleUpdateStatus(detailData.id, 'completed')}>
                    标记已完成
                  </Button>
                )}
                {(detailData.status === 'paid' || detailData.status === 'shipped') && (
                  <Button danger onClick={() => handleUpdateStatus(detailData.id, 'refunded')}>
                    退款
                  </Button>
                )}
              </Space>
            </Card>
          </div>
        )}
      </Drawer>

      <Modal
        title="绑定溯源码"
        open={traceModalVisible}
        onCancel={() => setTraceModalVisible(false)}
        onOk={handleTraceCodeSave}
        width={500}
      >
        <Select
          style={{ width: '100%' }}
          placeholder="请选择溯源码"
          showSearch
          optionFilterProp="children"
          value={selectedTraceCode}
          onChange={setSelectedTraceCode}
        >
          {traceCodeList.map(tc => (
            <Option key={tc.id} value={tc.id}>
              {tc.code} - {tc.product_name} ({tc.specification})
            </Option>
          ))}
        </Select>
      </Modal>
    </div>
  )
}
