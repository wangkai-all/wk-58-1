import React, { useState } from 'react'
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom'
import { Layout, Menu, Button } from 'antd'
import {
  DashboardOutlined,
  ShopOutlined,
  ApiOutlined,
  ExperimentOutlined,
  TagsOutlined,
  ShoppingCartOutlined,
  SearchOutlined,
  MenuUnfoldOutlined,
  MenuFoldOutlined
} from '@ant-design/icons'
import Dashboard from './pages/Dashboard.jsx'
import FarmManagement from './pages/FarmManagement.jsx'
import BatchManagement from './pages/BatchManagement.jsx'
import QualityTest from './pages/QualityTest.jsx'
import TraceCode from './pages/TraceCode.jsx'
import ProductManagement from './pages/ProductManagement.jsx'
import OrderManagement from './pages/OrderManagement.jsx'
import TraceQuery from './pages/TraceQuery.jsx'
import ConsumerTrace from './pages/ConsumerTrace.jsx'

const { Header, Sider, Content } = Layout

function AdminLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const menuItems = [
    {
      key: '/',
      icon: <DashboardOutlined />,
      label: '数据概览',
      onClick: () => navigate('/')
    },
    {
      key: 'farm',
      icon: <ShopOutlined />,
      label: '蜂场管理',
      children: [
        { key: '/farms', label: '蜂场列表', onClick: () => navigate('/farms') },
        { key: '/hives', label: '蜂箱管理', onClick: () => navigate('/hives') },
        { key: '/health-checks', label: '健康检查', onClick: () => navigate('/health-checks') }
      ]
    },
    {
      key: '/batches',
      icon: <ApiOutlined />,
      label: '批次管理',
      onClick: () => navigate('/batches')
    },
    {
      key: '/quality-tests',
      icon: <ExperimentOutlined />,
      label: '质检管理',
      onClick: () => navigate('/quality-tests')
    },
    {
      key: '/trace-codes',
      icon: <TagsOutlined />,
      label: '溯源码管理',
      onClick: () => navigate('/trace-codes')
    },
    {
      key: 'mall',
      icon: <ShoppingCartOutlined />,
      label: '商城管理',
      children: [
        { key: '/products', label: '产品管理', onClick: () => navigate('/products') },
        { key: '/orders', label: '订单管理', onClick: () => navigate('/orders') }
      ]
    },
    {
      key: '/trace-query',
      icon: <SearchOutlined />,
      label: '溯源查询',
      onClick: () => navigate('/trace-query')
    }
  ]

  const getSelectedKeys = () => {
    const path = location.pathname
    if (path === '/') return ['/']
    if (path.startsWith('/farms') || path.startsWith('/hives') || path.startsWith('/health-checks')) return [path]
    return [path]
  }

  const getOpenKeys = () => {
    const path = location.pathname
    const keys = []
    if (path.startsWith('/farms') || path.startsWith('/hives') || path.startsWith('/health-checks')) keys.push('farm')
    if (path.startsWith('/products') || path.startsWith('/orders')) keys.push('mall')
    return keys
  }

  return (
    <Layout className="app-layout">
      <Sider
        trigger={null}
        collapsible
        collapsed={collapsed}
        className="app-sider"
        width={220}
      >
        <div style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#fff7ed',
          color: '#d97706',
          fontSize: collapsed ? 12 : 16,
          fontWeight: 'bold'
        }}>
          {collapsed ? '🐝' : '🐝 蜂蜜溯源系统'}
        </div>
        <Menu
          mode="inline"
          selectedKeys={getSelectedKeys()}
          defaultOpenKeys={getOpenKeys()}
          items={menuItems}
          style={{ borderRight: 0 }}
        />
      </Sider>
      <Layout>
        <Header className="app-header">
          <Button
            type="text"
            icon={collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={() => setCollapsed(!collapsed)}
            style={{ fontSize: '16px', width: 64, height: 64, color: 'white' }}
          />
          <h1>蜂场管理与蜂蜜批次溯源系统</h1>
          <div style={{ color: 'white', fontSize: 14 }}>
            <Link to="/consumer/trace" style={{ color: 'white', marginRight: 16 }} target="_blank">消费者溯源入口</Link>
            管理员
          </div>
        </Header>
        <Content className="app-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/farms" element={<FarmManagement />} />
            <Route path="/hives" element={<FarmManagement showHives />} />
            <Route path="/health-checks" element={<FarmManagement showHealthChecks />} />
            <Route path="/batches" element={<BatchManagement />} />
            <Route path="/quality-tests" element={<QualityTest />} />
            <Route path="/trace-codes" element={<TraceCode />} />
            <Route path="/products" element={<ProductManagement />} />
            <Route path="/orders" element={<OrderManagement />} />
            <Route path="/trace-query" element={<TraceQuery />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  )
}

export default function AppWrapper() {
  return (
    <Router>
      <Routes>
        <Route path="/consumer/trace" element={<ConsumerTrace />} />
        <Route path="/*" element={<AdminLayout />} />
      </Routes>
    </Router>
  )
}
