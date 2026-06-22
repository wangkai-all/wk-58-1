import React, { useState, useEffect } from 'react'
import {
  Input, Button, Card, Descriptions, Tag, Space, List, message,
  Result, Timeline, Statistic, Row, Col
} from 'antd'
import {
  SearchOutlined, CheckCircleOutlined, EnvironmentOutlined,
  GoldOutlined, SafetyOutlined, ShoppingOutlined
} from '@ant-design/icons'
import { traceApi } from '../api'
import { useSearchParams, useNavigate } from 'react-router-dom'

const { Search } = Input

export default function ConsumerTrace() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [data, setData] = useState(null)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    const codeParam = searchParams.get('code')
    if (codeParam) {
      setCode(codeParam)
      handleSearch(codeParam)
    }
  }, [])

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

  const stepIcons = [
    <EnvironmentOutlined style={{ fontSize: 24, color: '#10b981' }} />,
    <GoldOutlined style={{ fontSize: 24, color: '#f59e0b' }} />,
    <SafetyOutlined style={{ fontSize: 24, color: '#3b82f6' }} />,
    <ShoppingOutlined style={{ fontSize: 24, color: '#8b5cf6' }} />,
    <CheckCircleOutlined style={{ fontSize: 24, color: '#10b981' }} />
  ]

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 50%, #fcd34d 100%)',
      padding: '20px 16px'
    }}>
      <div style={{ maxWidth: 600, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🐝</div>
          <h1 style={{ color: '#92400e', fontSize: 24, marginBottom: 4 }}>蜂蜜溯源查询</h1>
          <p style={{ color: '#b45309', fontSize: 14 }}>扫码追溯，放心好蜜</p>
        </div>

        {!data && !notFound && (
          <Card style={{ borderRadius: 16, boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
            <Search
              placeholder="请输入16位溯源码"
              enterButton={<SearchOutlined />}
              size="large"
              loading={loading}
              onSearch={handleSearch}
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <p style={{ textAlign: 'center', color: '#9ca3af', marginTop: 12, fontSize: 12 }}>
              扫描产品包装上的二维码或手动输入溯源码
            </p>

            <div style={{ marginTop: 24 }}>
              <h4 style={{ color: '#78350f', marginBottom: 12 }}>溯源流程</h4>
              <Row gutter={8}>
                {['蜂场养殖', '采蜜生产', '质量检测', '包装出厂', '消费查询'].map((item, i) => (
                  <Col span={24} key={i} style={{ marginBottom: 8 }}>
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '10px 12px',
                      background: '#fffbeb',
                      borderRadius: 8
                    }}>
                      <div style={{
                        width: 36,
                        height: 36,
                        borderRadius: '50%',
                        background: '#fde68a',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginRight: 12
                      }}>
                        <span style={{ color: '#92400e', fontWeight: 'bold' }}>{i + 1}</span>
                      </div>
                      <span style={{ color: '#78350f' }}>{item}</span>
                    </div>
                  </Col>
                ))}
              </Row>
            </div>
          </Card>
        )}

        {notFound && (
          <Card style={{ borderRadius: 16 }}>
            <Result
              status="warning"
              title="未找到溯源信息"
              subTitle="请检查溯源码是否正确，或联系客服确认"
              extra={
                <Button type="primary" onClick={() => { setNotFound(false); setCode('') }}>
                  重新查询
                </Button>
              }
            />
          </Card>
        )}

        {data && (
          <div>
            <Card
              style={{
                borderRadius: 16,
                marginBottom: 12,
                background: 'linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)'
              }}
              bodyStyle={{ padding: 20 }}
            >
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: 36, marginBottom: 8 }}>🍯</div>
                <h2 style={{ color: '#92400e', marginBottom: 4 }}>{data.product_info?.name}</h2>
                <p style={{ color: '#b45309', marginBottom: 0 }}>{data.product_info?.specification}</p>
              </div>
              <div style={{
                display: 'flex',
                justifyContent: 'space-around',
                marginTop: 16,
                paddingTop: 16,
                borderTop: '1px dashed #fcd34d'
              }}>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 20, fontWeight: 'bold', color: '#92400e' }}>{data.product_info?.net_content || '-'}g</div>
                  <div style={{ fontSize: 12, color: '#b45309' }}>净含量</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 20, fontWeight: 'bold', color: '#92400e' }}>{data.quality_info?.result === 'qualified' ? '✓' : '✗'}</div>
                  <div style={{ fontSize: 12, color: '#b45309' }}>质检</div>
                </div>
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: 20, fontWeight: 'bold', color: '#92400e' }}>{data.scan_count}</div>
                  <div style={{ fontSize: 12, color: '#b45309' }}>查询次数</div>
                </div>
              </div>
            </Card>

            <Card title="溯源链路" style={{ borderRadius: 16, marginBottom: 12 }}>
              <Timeline
                mode="left"
                items={data.trace_chain?.map((step, index) => ({
                  color: 'green',
                  dot: stepIcons[index],
                  children: (
                    <div>
                      <h4 style={{ marginBottom: 4, color: '#78350f' }}>{step.title}</h4>
                      {step.date && (
                        <p style={{ color: '#9ca3af', fontSize: 12, marginBottom: 6 }}>{step.date}</p>
                      )}
                      <p style={{ color: '#4b5563', fontSize: 13, marginBottom: 0, lineHeight: 1.6 }}>
                        {step.description}
                      </p>
                    </div>
                  )
                }))}
              />
            </Card>

            <Card title="蜂场信息" style={{ borderRadius: 16, marginBottom: 12 }} size="small">
              <Descriptions column={1} size="small">
                <Descriptions.Item label="蜂场名称">{data.farm_info?.name}</Descriptions.Item>
                <Descriptions.Item label="所在位置">{data.farm_info?.location}</Descriptions.Item>
                <Descriptions.Item label="养殖面积">{data.farm_info?.area || '-'} 亩</Descriptions.Item>
                <Descriptions.Item label="负责人">{data.farm_info?.manager || '-'}</Descriptions.Item>
              </Descriptions>
            </Card>

            <Card title="批次信息" style={{ borderRadius: 16, marginBottom: 12 }} size="small">
              <Descriptions column={1} size="small">
                <Descriptions.Item label="批次编号">{data.batch_info?.batch_code}</Descriptions.Item>
                <Descriptions.Item label="蜂蜜类型">{data.batch_info?.honey_type}</Descriptions.Item>
                <Descriptions.Item label="蜜源植物">{data.batch_info?.plant_source || '-'}</Descriptions.Item>
                <Descriptions.Item label="采蜜日期">{data.batch_info?.harvest_date || '-'}</Descriptions.Item>
              </Descriptions>
            </Card>

            <Card title="质检报告" style={{ borderRadius: 16, marginBottom: 12 }} size="small">
              {data.quality_info && data.quality_info.test_date ? (
                <>
                  <div style={{
                    textAlign: 'center',
                    padding: '12px',
                    background: data.quality_info.result === 'qualified' ? '#f0fdf4' : '#fef2f2',
                    borderRadius: 8,
                    marginBottom: 12
                  }}>
                    <Tag color={data.quality_info.result === 'qualified' ? 'green' : 'red'} style={{ fontSize: 16, padding: '4px 16px' }}>
                      {data.quality_info.result === 'qualified' ? '✓ 检测合格' : '✗ 检测不合格'}
                    </Tag>
                    <p style={{ fontSize: 12, color: '#6b7280', marginTop: 8, marginBottom: 0 }}>
                      检测日期：{data.quality_info.test_date} · 检测标准：{data.quality_info.test_standard || '国家标准'}
                    </p>
                  </div>
                  <Row gutter={[8, 8]}>
                    {[
                      { label: '水分含量', value: data.quality_info.moisture_content, unit: '%' },
                      { label: 'HMF', value: data.quality_info.hmf, unit: 'mg/kg' },
                      { label: '淀粉酶活性', value: data.quality_info.diastase_activity, unit: '' },
                      { label: 'pH值', value: data.quality_info.ph_value, unit: '' },
                      { label: '蔗糖', value: data.quality_info.sucrose, unit: 'g/100g' },
                      { label: '还原糖', value: data.quality_info.reducing_sugar, unit: 'g/100g' },
                    ].map((item, i) => (
                      <Col span={8} key={i}>
                        <div style={{ textAlign: 'center', padding: '8px 4px', background: '#f9fafb', borderRadius: 4 }}>
                          <div style={{ fontSize: 11, color: '#6b7280' }}>{item.label}</div>
                          <div style={{ fontSize: 14, fontWeight: 600, color: '#1f2937' }}>
                            {item.value !== null && item.value !== undefined ? item.value : '-'}
                          </div>
                          {item.unit && <div style={{ fontSize: 10, color: '#9ca3af' }}>{item.unit}</div>}
                        </div>
                      </Col>
                    ))}
                  </Row>
                </>
              ) : (
                <p style={{ textAlign: 'center', color: '#9ca3af', padding: 20 }}>暂无质检数据</p>
              )}
            </Card>

            {data.hives && data.hives.length > 0 && (
              <Card title={`参与蜂箱 (${data.hives.length}个)`} style={{ borderRadius: 16, marginBottom: 12 }} size="small">
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {data.hives.map((h, i) => (
                    <Tag key={i} color="gold">{h.hive_code}</Tag>
                  ))}
                </div>
              </Card>
            )}

            <Card size="small" style={{ borderRadius: 16, textAlign: 'center' }}>
              <p style={{ color: '#9ca3af', fontSize: 12, marginBottom: 4 }}>
                溯源码：<strong style={{ color: '#92400e' }}>{data.trace_code}</strong>
              </p>
              <p style={{ color: '#b45309', fontSize: 11, marginBottom: 0 }}>
                感谢您的信任 · 好蜂蜜自然甜
              </p>
            </Card>

            <div style={{ textAlign: 'center', marginTop: 16 }}>
              <Button onClick={() => { setData(null); setCode(''); navigate('/consumer/trace') }}>
                再查一个
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
