import React, { useState, useEffect } from 'react'
import {
  Table, Button, Modal, Form, Input, InputNumber, Select,
  DatePicker, message, Space, Popconfirm, Card, Row, Col, Tag, Drawer,
  Descriptions, List
} from 'antd'
import { PlusOutlined, EditOutlined, DeleteOutlined, EyeOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { farmApi, hiveApi, healthCheckApi } from '../api'

const { TextArea } = Input
const { Option } = Select

export default function FarmManagement({ showHives = false, showHealthChecks = false }) {
  const [activeTab, setActiveTab] = useState(showHives ? 'hives' : showHealthChecks ? 'health' : 'farms')
  
  const [farms, setFarms] = useState([])
  const [farmLoading, setFarmLoading] = useState(false)
  const [farmPage, setFarmPage] = useState(1)
  const [farmTotal, setFarmTotal] = useState(0)
  
  const [hives, setHives] = useState([])
  const [hiveLoading, setHiveLoading] = useState(false)
  const [hivePage, setHivePage] = useState(1)
  const [hiveTotal, setHiveTotal] = useState(0)
  
  const [checks, setChecks] = useState([])
  const [checkLoading, setCheckLoading] = useState(false)
  const [checkPage, setCheckPage] = useState(1)
  const [checkTotal, setCheckTotal] = useState(0)
  
  const [farmModal, setFarmModal] = useState(false)
  const [hiveModal, setHiveModal] = useState(false)
  const [checkModal, setCheckModal] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [detailVisible, setDetailVisible] = useState(false)
  const [detailData, setDetailData] = useState(null)
  const [detailType, setDetailType] = useState('')

  const [farmForm] = Form.useForm()
  const [hiveForm] = Form.useForm()
  const [checkForm] = Form.useForm()

  const [farmList, setFarmList] = useState([])
  const [hiveList, setHiveList] = useState([])

  useEffect(() => {
    if (activeTab === 'farms') loadFarms()
    else if (activeTab === 'hives') loadHives()
    else if (activeTab === 'health') loadHealthChecks()
  }, [activeTab])

  useEffect(() => {
    loadFarmList()
  }, [])

  const loadFarmList = async () => {
    try {
      const data = await farmApi.allList()
      setFarmList(data)
    } catch (err) {
      console.error(err)
    }
  }

  const loadFarms = async (page = 1) => {
    setFarmLoading(true)
    try {
      const data = await farmApi.list({ page, pageSize: 10 })
      setFarms(data.list)
      setFarmTotal(data.total)
      setFarmPage(page)
    } finally {
      setFarmLoading(false)
    }
  }

  const loadHives = async (page = 1) => {
    setHiveLoading(true)
    try {
      const data = await hiveApi.list({ page, pageSize: 10 })
      setHives(data.list)
      setHiveTotal(data.total)
      setHivePage(page)
    } finally {
      setHiveLoading(false)
    }
  }

  const loadHealthChecks = async (page = 1) => {
    setCheckLoading(true)
    try {
      const data = await healthCheckApi.list({ page, pageSize: 10 })
      setChecks(data.list)
      setCheckTotal(data.total)
      setCheckPage(page)
    } finally {
      setCheckLoading(false)
    }
  }

  const handleAddFarm = () => {
    setEditingItem(null)
    farmForm.resetFields()
    setFarmModal(true)
  }

  const handleEditFarm = (record) => {
    setEditingItem(record)
    farmForm.setFieldsValue(record)
    setFarmModal(true)
  }

  const handleSaveFarm = async (values) => {
    try {
      if (editingItem) {
        await farmApi.update(editingItem.id, values)
        message.success('更新成功')
      } else {
        await farmApi.create(values)
        message.success('创建成功')
      }
      setFarmModal(false)
      loadFarms(farmPage)
      loadFarmList()
    } catch (err) {
      message.error(editingItem ? '更新失败' : '创建失败')
    }
  }

  const handleDeleteFarm = async (id) => {
    try {
      await farmApi.delete(id)
      message.success('删除成功')
      loadFarms(farmPage)
      loadFarmList()
    } catch (err) {
      message.error('删除失败')
    }
  }

  const handleViewFarm = async (record) => {
    setDetailType('farm')
    const data = await farmApi.detail(record.id)
    setDetailData(data)
    setDetailVisible(true)
  }

  const handleAddHive = () => {
    setEditingItem(null)
    hiveForm.resetFields()
    setHiveModal(true)
  }

  const handleEditHive = (record) => {
    setEditingItem(record)
    hiveForm.setFieldsValue({
      ...record,
      install_date: record.install_date ? dayjs(record.install_date) : null
    })
    setHiveModal(true)
  }

  const handleSaveHive = async (values) => {
    const data = {
      ...values,
      install_date: values.install_date ? values.install_date.format('YYYY-MM-DD') : null
    }
    try {
      if (editingItem) {
        await hiveApi.update(editingItem.id, data)
        message.success('更新成功')
      } else {
        await hiveApi.create(data)
        message.success('创建成功')
      }
      setHiveModal(false)
      loadHives(hivePage)
    } catch (err) {
      message.error(editingItem ? '更新失败' : '创建失败')
    }
  }

  const handleDeleteHive = async (id) => {
    try {
      await hiveApi.delete(id)
      message.success('删除成功')
      loadHives(hivePage)
    } catch (err) {
      message.error('删除失败')
    }
  }

  const handleViewHive = async (record) => {
    setDetailType('hive')
    const data = await hiveApi.detail(record.id)
    setDetailData(data)
    setDetailVisible(true)
  }

  const handleAddCheck = () => {
    setEditingItem(null)
    checkForm.resetFields()
    setCheckModal(true)
  }

  const handleEditCheck = (record) => {
    setEditingItem(record)
    checkForm.setFieldsValue({
      ...record,
      check_date: dayjs(record.check_date),
      disease_detected: !!record.disease_detected
    })
    setCheckModal(true)
  }

  const handleSaveCheck = async (values) => {
    const data = {
      ...values,
      check_date: values.check_date.format('YYYY-MM-DD')
    }
    try {
      if (editingItem) {
        await healthCheckApi.update(editingItem.id, data)
        message.success('更新成功')
      } else {
        await healthCheckApi.create(data)
        message.success('创建成功')
      }
      setCheckModal(false)
      loadHealthChecks(checkPage)
    } catch (err) {
      message.error(editingItem ? '更新失败' : '创建失败')
    }
  }

  const handleDeleteCheck = async (id) => {
    try {
      await healthCheckApi.delete(id)
      message.success('删除成功')
      loadHealthChecks(checkPage)
    } catch (err) {
      message.error('删除失败')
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

  const farmColumns = [
    { title: '蜂场名称', dataIndex: 'name', key: 'name' },
    { title: '位置', dataIndex: 'location', key: 'location' },
    { title: '面积(亩)', dataIndex: 'area', key: 'area', width: 100 },
    { title: '负责人', dataIndex: 'manager', key: 'manager', width: 100 },
    { title: '蜂箱数', dataIndex: 'hive_count', key: 'hive_count', width: 80 },
    { title: '活跃蜂箱', dataIndex: 'active_hive_count', key: 'active_hive_count', width: 100 },
    {
      title: '操作',
      key: 'actions',
      width: 180,
      render: (_, record) => (
        <Space>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleViewFarm(record)}>查看</Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEditFarm(record)}>编辑</Button>
          <Popconfirm title="确定删除?" onConfirm={() => handleDeleteFarm(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  const hiveColumns = [
    { title: '蜂箱编号', dataIndex: 'hive_code', key: 'hive_code' },
    { title: '所属蜂场', dataIndex: 'farm_name', key: 'farm_name' },
    { title: '蜂种', dataIndex: 'bee_species', key: 'bee_species' },
    { title: '安置日期', dataIndex: 'install_date', key: 'install_date' },
    {
      title: '状态',
      dataIndex: 'status',
      key: 'status',
      render: (status) => {
        const statusMap = {
          active: { color: 'green', text: '活跃' },
          inactive: { color: 'default', text: '停用' },
          sick: { color: 'red', text: '患病' }
        }
        const s = statusMap[status] || { color: 'default', text: status }
        return <Tag color={s.color}>{s.text}</Tag>
      }
    },
    {
      title: '操作',
      key: 'actions',
      width: 180,
      render: (_, record) => (
        <Space>
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => handleViewHive(record)}>详情</Button>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEditHive(record)}>编辑</Button>
          <Popconfirm title="确定删除?" onConfirm={() => handleDeleteHive(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  const checkColumns = [
    { title: '检查日期', dataIndex: 'check_date', key: 'check_date' },
    { title: '蜂箱编号', dataIndex: 'hive_code', key: 'hive_code' },
    { title: '蜂种', dataIndex: 'bee_species', key: 'bee_species' },
    { title: '蜜蜂数量', dataIndex: 'bee_count', key: 'bee_count' },
    { title: '蜜储量(kg)', dataIndex: 'honey_stores', key: 'honey_stores' },
    {
      title: '整体健康',
      dataIndex: 'overall_health',
      key: 'overall_health',
      render: (v) => {
        const map = { good: 'green', normal: 'blue', poor: 'red' }
        return <Tag color={map[v] || 'default'}>{v || '-'}</Tag>
      }
    },
    {
      title: '操作',
      key: 'actions',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button type="link" size="small" icon={<EditOutlined />} onClick={() => handleEditCheck(record)}>编辑</Button>
          <Popconfirm title="确定删除?" onConfirm={() => handleDeleteCheck(record.id)}>
            <Button type="link" size="small" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      )
    }
  ]

  return (
    <div>
      <h2 className="page-title">
        {activeTab === 'farms' ? '蜂场管理' : activeTab === 'hives' ? '蜂箱管理' : '健康检查'}
      </h2>

      <Card
        tabList={[
          { key: 'farms', tab: '蜂场列表' },
          { key: 'hives', tab: '蜂箱管理' },
          { key: 'health', tab: '健康检查' }
        ]}
        activeTabKey={activeTab}
        onTabChange={setActiveTab}
      >
        {activeTab === 'farms' && (
          <div>
            <div style={{ marginBottom: 16 }}>
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAddFarm}>
                新增蜂场
              </Button>
            </div>
            <Table
              columns={farmColumns}
              dataSource={farms}
              rowKey="id"
              loading={farmLoading}
              pagination={{ current: farmPage, total: farmTotal, pageSize: 10, onChange: loadFarms }}
            />
          </div>
        )}

        {activeTab === 'hives' && (
          <div>
            <div style={{ marginBottom: 16 }}>
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAddHive}>
                新增蜂箱
              </Button>
            </div>
            <Table
              columns={hiveColumns}
              dataSource={hives}
              rowKey="id"
              loading={hiveLoading}
              pagination={{ current: hivePage, total: hiveTotal, pageSize: 10, onChange: loadHives }}
            />
          </div>
        )}

        {activeTab === 'health' && (
          <div>
            <div style={{ marginBottom: 16 }}>
              <Button type="primary" icon={<PlusOutlined />} onClick={handleAddCheck}>
                新增检查记录
              </Button>
            </div>
            <Table
              columns={checkColumns}
              dataSource={checks}
              rowKey="id"
              loading={checkLoading}
              pagination={{ current: checkPage, total: checkTotal, pageSize: 10, onChange: loadHealthChecks }}
            />
          </div>
        )}
      </Card>

      <Modal
        title={editingItem ? '编辑蜂场' : '新增蜂场'}
        open={farmModal}
        onCancel={() => setFarmModal(false)}
        footer={null}
        width={600}
      >
        <Form form={farmForm} layout="vertical" onFinish={handleSaveFarm}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="name" label="蜂场名称" rules={[{ required: true, message: '请输入蜂场名称' }]}>
                <Input placeholder="请输入蜂场名称" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="location" label="位置" rules={[{ required: true, message: '请输入位置' }]}>
                <Input placeholder="请输入位置" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="area" label="面积(亩)">
                <InputNumber style={{ width: '100%' }} placeholder="请输入面积" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="manager" label="负责人">
                <Input placeholder="请输入负责人" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="phone" label="联系电话">
                <Input placeholder="请输入联系电话" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="description" label="描述">
                <TextArea rows={3} placeholder="请输入描述" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setFarmModal(false)}>取消</Button>
              <Button type="primary" htmlType="submit">保存</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingItem ? '编辑蜂箱' : '新增蜂箱'}
        open={hiveModal}
        onCancel={() => setHiveModal(false)}
        footer={null}
        width={600}
      >
        <Form form={hiveForm} layout="vertical" onFinish={handleSaveHive}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="farm_id" label="所属蜂场" rules={[{ required: true, message: '请选择蜂场' }]}>
                <Select placeholder="请选择蜂场" onChange={handleFarmChange}>
                  {farmList.map(farm => (
                    <Option key={farm.id} value={farm.id}>{farm.name}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="hive_code" label="蜂箱编号" rules={[{ required: true, message: '请输入蜂箱编号' }]}>
                <Input placeholder="请输入蜂箱编号" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="bee_species" label="蜂种" rules={[{ required: true, message: '请输入蜂种' }]}>
                <Input placeholder="如：意大利蜂、中华蜜蜂" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="install_date" label="安置日期">
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="status" label="状态">
                <Select defaultValue="active">
                  <Option value="active">活跃</Option>
                  <Option value="inactive">停用</Option>
                  <Option value="sick">患病</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="queen_age" label="蜂王年龄(月)">
                <InputNumber style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="notes" label="备注">
                <TextArea rows={3} placeholder="请输入备注" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setHiveModal(false)}>取消</Button>
              <Button type="primary" htmlType="submit">保存</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Modal
        title={editingItem ? '编辑健康检查' : '新增健康检查'}
        open={checkModal}
        onCancel={() => setCheckModal(false)}
        footer={null}
        width={700}
      >
        <Form form={checkForm} layout="vertical" onFinish={handleSaveCheck}>
          <Row gutter={16}>
            <Col span={12}>
              <Form.Item name="hive_id" label="蜂箱" rules={[{ required: true, message: '请选择蜂箱' }]}>
                <Select placeholder="请选择蜂箱" showSearch optionFilterProp="children">
                  {hiveList.map(h => (
                    <Option key={h.id} value={h.id}>{h.hive_code} - {h.bee_species}</Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="check_date" label="检查日期" rules={[{ required: true, message: '请选择日期' }]}>
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="bee_count" label="蜜蜂数量">
                <InputNumber style={{ width: '100%' }} placeholder="约多少只" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="honey_stores" label="蜜储量(kg)">
                <InputNumber style={{ width: '100%' }} step={0.5} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="pollen_stores" label="花粉储量(kg)">
                <InputNumber style={{ width: '100%' }} step={0.5} />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="brood_pattern" label="子脾形态">
                <Input placeholder="如：整齐、散乱" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="overall_health" label="整体健康状况">
                <Select>
                  <Option value="good">良好</Option>
                  <Option value="normal">一般</Option>
                  <Option value="poor">较差</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="disease_detected" label="是否检测到疾病" valuePropName="checked">
                <Select>
                  <Option value={false}>否</Option>
                  <Option value={true}>是</Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="disease_type" label="疾病类型">
                <Input placeholder="如：蜂螨、白垩病" />
              </Form.Item>
            </Col>
            <Col span={12}>
              <Form.Item name="treatment" label="治疗方案">
                <Input placeholder="治疗方案" />
              </Form.Item>
            </Col>
            <Col span={24}>
              <Form.Item name="notes" label="备注">
                <TextArea rows={3} placeholder="请输入备注" />
              </Form.Item>
            </Col>
          </Row>
          <Form.Item style={{ textAlign: 'right', marginBottom: 0 }}>
            <Space>
              <Button onClick={() => setCheckModal(false)}>取消</Button>
              <Button type="primary" htmlType="submit">保存</Button>
            </Space>
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        title="详情"
        width={600}
        open={detailVisible}
        onClose={() => setDetailVisible(false)}
      >
        {detailType === 'farm' && detailData && (
          <div>
            <Descriptions title="蜂场信息" column={1} bordered size="small">
              <Descriptions.Item label="蜂场名称">{detailData.name}</Descriptions.Item>
              <Descriptions.Item label="位置">{detailData.location}</Descriptions.Item>
              <Descriptions.Item label="面积">{detailData.area || '-'} 亩</Descriptions.Item>
              <Descriptions.Item label="负责人">{detailData.manager || '-'}</Descriptions.Item>
              <Descriptions.Item label="联系电话">{detailData.phone || '-'}</Descriptions.Item>
              <Descriptions.Item label="描述">{detailData.description || '-'}</Descriptions.Item>
            </Descriptions>
            <h4 style={{ marginTop: 16, marginBottom: 8 }}>蜂箱列表</h4>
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
          </div>
        )}
        {detailType === 'hive' && detailData && (
          <div>
            <Descriptions title="蜂箱信息" column={1} bordered size="small">
              <Descriptions.Item label="蜂箱编号">{detailData.hive_code}</Descriptions.Item>
              <Descriptions.Item label="所属蜂场">{detailData.farm_name}</Descriptions.Item>
              <Descriptions.Item label="蜂种">{detailData.bee_species}</Descriptions.Item>
              <Descriptions.Item label="安置日期">{detailData.install_date || '-'}</Descriptions.Item>
              <Descriptions.Item label="状态">{detailData.status === 'active' ? '活跃' : detailData.status === 'sick' ? '患病' : '停用'}</Descriptions.Item>
              <Descriptions.Item label="蜂王年龄">{detailData.queen_age ? detailData.queen_age + '个月' : '-'}</Descriptions.Item>
              <Descriptions.Item label="备注">{detailData.notes || '-'}</Descriptions.Item>
            </Descriptions>
            <h4 style={{ marginTop: 16, marginBottom: 8 }}>最近健康检查</h4>
            <List
              size="small"
              dataSource={detailData.health_checks || []}
              renderItem={item => (
                <List.Item key={item.id}>
                  <List.Item.Meta
                    title={item.check_date}
                    description={`蜜蜂数量: ${item.bee_count || '-'}只 | 蜜储量: ${item.honey_stores || '-'}kg | 健康: ${item.overall_health || '-'}`}
                  />
                </List.Item>
              )}
            />
          </div>
        )}
      </Drawer>
    </div>
  )
}
