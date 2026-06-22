import React, { useState, useEffect } from 'react'
import { Row, Col, Card, Statistic, Table, Tag, Progress, List } from 'antd'
import {
  ShopOutlined,
  ApiOutlined,
  ExperimentOutlined,
  ShoppingCartOutlined,
  TagsOutlined
} from '@ant-design/icons'
import { farmApi, hiveApi, batchApi, orderApi, productApi } from '../api'

export default function Dashboard() {
  const [stats, setStats] = useState({
    farmCount: 0,
    hiveCount: 0,
    batchCount: 0,
    orderCount: 0,
    productCount: 0,
    traceCodeCount: 0
  })
  const [recentBatches, setRecentBatches] = useState([])
  const [recentOrders, setRecentOrders] = useState([])

  useEffect(() => {
    loadData()
  }, [])

  const loadData = async () => {
    try {
      const [farms, hives, batches, orders, products] = await Promise.all([
        farmApi.list({ pageSize: 100 }),
        hiveApi.list({ pageSize: 100 }),
        batchApi.list({ pageSize: 5 }),
        orderApi.list({ pageSize: 5 }),
        productApi.list({ pageSize: 100 })
      ])
      
      setStats({
        farmCount: farms.total || 0,
        hiveCount: hives.total || 0,
        batchCount: batches.total || 0,
        orderCount: orders.total || 0,
        productCount: products.total || 0,
        traceCodeCount: 0
      })
      
      setRecentBatches(batches.list || [])
      setRecentOrders(orders.list || [])
    } catch (err) {
      console.error('加载数据失败:', err)
    }
  }

  const batchColumns = [
    { title: '批次编号', dataIndex: 'batch_code', key: 'batch_code' },
    { title: '蜂蜜类型', dataIndex: 'honey_type', key: 'honey_type' },
    { title: '总产量(kg)', dataIndex: 'total_weight', key: 'total_weight' },
    {
      title: '库存占比',
      key: 'stock',
      render: (_, record) => {
        const percent = record.total_weight > 0 
          ? Math.round((record.remaining_weight / record.total_weight) * 100) 
          : 0
        return <Progress percent={percent} size="small" />
      }
    },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const statusMap = {
          pending: { color: 'default', text: '待检测' },
          qualified: { color: 'green', text: '合格' },
          unqualified: { color: 'red', text: '不合格' }
        }
        const s = statusMap[status] || { color: 'default', text: status }
        return <Tag color={s.color}>{s.text}</Tag>
      }
    }
  ]

  const orderColumns = [
    { title: '订单号', dataIndex: 'order_no', key: 'order_no' },
    { title: '客户', dataIndex: 'customer_name', key: 'customer_name' },
    { title: '金额(元)', dataIndex: 'total_amount', key: 'total_amount' },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const statusMap = {
          pending: { color: 'default', text: '待付款' },
          paid: { color: 'blue', text: '已付款' },
          shipped: { color: 'orange', text: '已发货' },
          completed: { color: 'green', text: '已完成' },
          cancelled: { color: 'red', text: '已取消' }
        }
        const s = statusMap[status] || { color: 'default', text: status }
        return <Tag color={s.color}>{s.text}</Tag>
      }
    }
  ]

  return (
    <div>
      <h2 className="page-title">数据概览</h2>
      
      <Row gutter={[16, 16]} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card>
            <Statistic
              title="蜂场数量"
              value={stats.farmCount}
              prefix={<ShopOutlined style={{ color: '#f59e0b' }} />}
              valueStyle={{ color: '#f59e0b' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="蜂箱数量"
              value={stats.hiveCount}
              prefix={<TagsOutlined style={{ color: '#10b981' }} />}
              valueStyle={{ color: '#10b981' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="批次数量"
              value={stats.batchCount}
              prefix={<ApiOutlined style={{ color: '#3b82f6' }} />}
              valueStyle={{ color: '#3b82f6' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card>
            <Statistic
              title="订单数量"
              value={stats.orderCount}
              prefix={<ShoppingCartOutlined style={{ color: '#8b5cf6' }} />}
              valueStyle={{ color: '#8b5cf6' }}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col span={14}>
          <Card title="最近批次" extra={<a href="#/batches">查看全部</a>}>
            <Table
              columns={batchColumns}
              dataSource={recentBatches}
              rowKey="id"
              size="small"
              pagination={false}
            />
          </Card>
        </Col>
        <Col span={10}>
          <Card title="最近订单" extra={<a href="#/orders">查看全部</a>}>
            <Table
              columns={orderColumns}
              dataSource={recentOrders}
              rowKey="id"
              size="small"
              pagination={false}
            />
          </Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={8}>
          <Card title="蜂场分布">
            <List
              dataSource={recentBatches.slice(0, 5)}
              renderItem={(item) => (
                <List.Item key={item.id}>
                  <List.Item.Meta
                    title={item.farm_name || '未知蜂场'}
                    description={item.farm_location || '-'}
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card title="蜂蜜类型统计">
            <List
              dataSource={['洋槐蜜', '荆条蜜', '椴树蜜', '枣花蜜']}
              renderItem={(item) => (
                <List.Item key={item}>
                  <span>{item}</span>
                  <Progress percent={Math.floor(Math.random() * 60 + 20)} size="small" style={{ width: 120 }} />
                </List.Item>
              )}
            />
          </Card>
        </Col>
        <Col span={8}>
          <Card title="产品种类">
            <List
              dataSource={['原蜜系列', '礼盒系列', '订阅套餐']}
              renderItem={(item, index) => (
                <List.Item key={item}>
                  <List.Item.Meta
                    title={item}
                    description={`${stats.productCount - index} 款产品`}
                  />
                </List.Item>
              )}
            />
          </Card>
        </Col>
      </Row>
    </div>
  )
}
