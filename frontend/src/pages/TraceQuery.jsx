import React, { useState } from 'react'
import {
  Input, Button, Card, Descriptions, Tag, Space, List, message,
  Result, Timeline, Statistic
} from 'antd'
import { SearchOutlined, CheckCircleOutlined, EnvironmentOutlined } from '@ant-design/icons'
import { traceApi } from '../api'

const { Search } = Input

export default function TraceQuery() {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState(null)
  const [notFound, setNotFound] = useState(false)

  const handleSearch = async (value) => {
    if (!value?.trim()) {
      message.warning('请输入溯源码')
      return
    }
    setLoading(true)
    setNotFound(false)
    setData(null)
    try {
      const result = await traceApi.query(value.trim())
      setData(result)
    } catch (err) {
      if (err.response?.status === 404) {
        setNotFound(true)
      } else {
        message.error('查询失败')
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <h2 className="page-title">溯源查询</h2>

      <Card style={{ marginBottom: 24 }}>
        <div style={{ maxWidth: 500, margin: '0 auto' }}>
          <Search
            placeholder="请输入溯源码进行查询"
            enterButton={<SearchOutlined />}
            size="large"
            loading={loading}
            onSearch={handleSearch}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
          <p style={{ textAlign: 'center', color: '#9ca3af', marginTop: 8, fontSize: 12 }}>
            输入产品包装上的16位溯源码，查询完整溯源信息
          </p>
        </div>
      </Card>

      {notFound && (
        <Result
          status="warning"
          title="未找到溯源信息"
          subTitle="请检查溯源码是否正确，或联系客服确认"
        />
      )}

      {data && (
        <div>
          <Card title="产品信息" style={{ marginBottom: 16 }}>
            <Descriptions column={3} size="small">
              <Descriptions.Item label="产品名称">{data.product_info.name}</Descriptions.Item>
              <Descriptions.Item label="规格">{data.product_info.specification || '-'}</Descriptions.Item>
              <Descriptions.Item label="净含量">{data.product_info.net_content || '-'}g</Descriptions.Item>
              <Descriptions.Item label="生产日期">{data.product_info.production_date || '-'}</Descriptions.Item>
              <Descriptions.Item label="保质期至">{data.product_info.expire_date || '-'}</Descriptions.Item>
              <Descriptions.Item label="产品类型">{data.product_info.type || '-'}</Descriptions.Item>
            </Descriptions>
          </Card>

          <Card title="溯源链条" style={{ marginBottom: 16 }}>
            <Timeline
              items={data.trace_chain?.map((step, index) => ({
                color: index < 4 ? 'green' : 'blue',
                children: (
                  <div>
                    <h4 style={{ marginBottom: 4 }}>{step.title}</h4>
                    {step.date && <p style={{ color: '#6b7280', fontSize: 12, marginBottom: 8 }}>{step.date}</p>}
                    <p style={{ color: '#4b5563', marginBottom: 0 }}>{step.description}</p>
                  </div>
                )
              }))}
            />
          </Card>

          <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
            <Card size="small" style={{ flex: 1 }}>
              <Statistic
                title="蜂场信息"
                value={data.farm_info?.name}
                prefix={<EnvironmentOutlined />}
                valueStyle={{ fontSize: 16 }}
              />
              <p style={{ color: '#6b7280', fontSize: 12, marginTop: 4, marginBottom: 0 }}>
                {data.farm_info?.location}
              </p>
            </Card>
            <Card size="small" style={{ flex: 1 }}>
              <Statistic
                title="批次信息"
                value={data.batch_info?.batch_code}
                prefix={<CheckCircleOutlined />}
                valueStyle={{ fontSize: 14 }}
              />
              <p style={{ color: '#6b7280', fontSize: 12, marginTop: 4, marginBottom: 0 }}>
                {data.batch_info?.honey_type} · {data.batch_info?.plant_source}
              </p>
            </Card>
            <Card size="small" style={{ flex: 1 }}>
              <Statistic
                title="质检状态"
                value={data.quality_info?.result === 'qualified' ? '合格' : data.quality_info?.result === 'unqualified' ? '不合格' : '待检测'}
                valueStyle={{ 
                  color: data.quality_info?.result === 'qualified' ? '#10b981' : '#ef4444',
                  fontSize: 18 
                }}
              />
              <p style={{ color: '#6b7280', fontSize: 12, marginTop: 4, marginBottom: 0 }}>
                {data.quality_info?.test_date || '-'}
              </p>
            </Card>
          </div>

          <Card title="详细质检报告" style={{ marginBottom: 16 }}>
            {data.quality_info ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
                {[
                  { label: '水分含量', value: data.quality_info.moisture_content, unit: '%', standard: '≤20%', pass: data.quality_info.moisture_content <= 20 },
                  { label: 'HMF', value: data.quality_info.hmf, unit: 'mg/kg', standard: '≤40mg/kg', pass: data.quality_info.hmf <= 40 },
                  { label: '淀粉酶活性', value: data.quality_info.diastase_activity, unit: '', standard: '≥8', pass: data.quality_info.diastase_activity >= 8 },
                  { label: 'pH值', value: data.quality_info.ph_value, unit: '', standard: '-', pass: true },
                  { label: '蔗糖', value: data.quality_info.sucrose, unit: 'g/100g', standard: '≤5g/100g', pass: data.quality_info.sucrose <= 5 },
                  { label: '还原糖', value: data.quality_info.reducing_sugar, unit: 'g/100g', standard: '≥60g/100g', pass: data.quality_info.reducing_sugar >= 60 },
                  { label: '电导率', value: data.quality_info.conductivity, unit: 'mS/cm', standard: '-', pass: true },
                  { label: '脯氨酸', value: data.quality_info.proline, unit: 'mg/kg', standard: '-', pass: true },
                ].map((item, i) => (
                  <div key={i} style={{
                    flex: '1 1 22%',
                    padding: '12px',
                    border: '1px solid #e5e7eb',
                    borderRadius: 6,
                    background: item.pass !== false ? '#f0fdf4' : '#fef2f2'
                  }}>
                    <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>{item.label}</div>
                    <div style={{ fontSize: 18, fontWeight: 600, color: item.pass !== false ? '#10b981' : '#ef4444' }}>
                      {item.value !== null && item.value !== undefined ? `${item.value} ${item.unit}` : '-'}
                    </div>
                    <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>标准：{item.standard}</div>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: '#9ca3af', textAlign: 'center', padding: 20 }}>暂无质检数据</p>
            )}
          </Card>

          {data.hives && data.hives.length > 0 && (
            <Card title={`参与蜂箱 (${data.hives.length}个)`} style={{ marginBottom: 16 }}>
              <List
                size="small"
                grid={{ gutter: 8, column: 4 }}
                dataSource={data.hives}
                renderItem={item => (
                  <List.Item>
                    <Card size="small">
                      <div style={{ fontWeight: 600 }}>{item.hive_code}</div>
                      <div style={{ fontSize: 12, color: '#6b7280' }}>{item.bee_species}</div>
                    </Card>
                  </List.Item>
                )}
              />
            </Card>
          )}

          <Card size="small" style={{ textAlign: 'center', color: '#6b7280' }}>
            <Space>
              <span>溯源码：<strong style={{ color: '#1f2937' }}>{data.trace_code}</strong></span>
              <span>已被查询 <strong style={{ color: '#f59e0b' }}>{data.scan_count}</strong> 次</span>
            </Space>
          </Card>
        </div>
      )}
    </div>
  )
}
