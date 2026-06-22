import axios from 'axios'

const request = axios.create({
  baseURL: '/api',
  timeout: 10000
})

request.interceptors.response.use(
  response => response.data,
  error => {
    console.error('API Error:', error)
    return Promise.reject(error)
  }
)

export const farmApi = {
  list: (params) => request.get('/farms', { params }),
  detail: (id) => request.get(`/farms/${id}`),
  allList: () => request.get('/farms/all/list'),
  create: (data) => request.post('/farms', data),
  update: (id, data) => request.put(`/farms/${id}`, data),
  delete: (id) => request.delete(`/farms/${id}`)
}

export const hiveApi = {
  list: (params) => request.get('/hives', { params }),
  detail: (id) => request.get(`/hives/${id}`),
  farmList: (farmId) => request.get(`/hives/farm/${farmId}/list`),
  create: (data) => request.post('/hives', data),
  update: (id, data) => request.put(`/hives/${id}`, data),
  delete: (id) => request.delete(`/hives/${id}`)
}

export const healthCheckApi = {
  list: (params) => request.get('/health-checks', { params }),
  detail: (id) => request.get(`/health-checks/${id}`),
  create: (data) => request.post('/health-checks', data),
  update: (id, data) => request.put(`/health-checks/${id}`, data),
  delete: (id) => request.delete(`/health-checks/${id}`)
}

export const batchApi = {
  list: (params) => request.get('/batches', { params }),
  detail: (id) => request.get(`/batches/${id}`),
  allList: () => request.get('/batches/all/list'),
  create: (data) => request.post('/batches', data),
  update: (id, data) => request.put(`/batches/${id}`, data),
  delete: (id) => request.delete(`/batches/${id}`),
  deductStock: (id, data) => request.post(`/batches/${id}/deduct-stock`, data),
  addStock: (id, data) => request.post(`/batches/${id}/add-stock`, data),
  inventoryLogs: (id, params) => request.get(`/batches/${id}/inventory-logs`, { params })
}

export const qualityTestApi = {
  list: (params) => request.get('/quality-tests', { params }),
  detail: (id) => request.get(`/quality-tests/${id}`),
  byBatch: (batchId) => request.get(`/quality-tests/batch/${batchId}`),
  create: (data) => request.post('/quality-tests', data),
  update: (id, data) => request.put(`/quality-tests/${id}`, data),
  delete: (id) => request.delete(`/quality-tests/${id}`)
}

export const traceCodeApi = {
  list: (params) => request.get('/trace-codes', { params }),
  detail: (id) => request.get(`/trace-codes/${id}`),
  byCode: (code) => request.get(`/trace-codes/code/${code}`),
  create: (data) => request.post('/trace-codes', data),
  batchGenerate: (data) => request.post('/trace-codes/batch-generate', data),
  update: (id, data) => request.put(`/trace-codes/${id}`, data),
  delete: (id) => request.delete(`/trace-codes/${id}`)
}

export const productApi = {
  list: (params) => request.get('/products', { params }),
  detail: (id) => request.get(`/products/${id}`),
  allList: () => request.get('/products/all/list'),
  create: (data) => request.post('/products', data),
  update: (id, data) => request.put(`/products/${id}`, data),
  delete: (id) => request.delete(`/products/${id}`),
  addBatch: (id, data) => request.post(`/products/${id}/add-batch`, data)
}

export const orderApi = {
  list: (params) => request.get('/orders', { params }),
  detail: (id) => request.get(`/orders/${id}`),
  create: (data) => request.post('/orders', data),
  updateStatus: (id, status) => request.put(`/orders/${id}/status`, { status }),
  assignTraceCode: (id, data) => request.put(`/orders/${id}/assign-trace-code`, data),
  delete: (id) => request.delete(`/orders/${id}`)
}

export const traceApi = {
  query: (code) => request.get('/trace', { params: { code } }),
  byBatch: (batchCode) => request.get(`/trace/batch/${batchCode}`)
}

export default request
