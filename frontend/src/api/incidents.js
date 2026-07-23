import axios from 'axios'

const api = axios.create({ baseURL: '/api' })

api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('it_token')
  if (token) cfg.headers.Authorization = `Bearer ${token}`
  return cfg
})

export const getIncidents = (params) => api.get('/incidents', { params }).then(r => r.data)
export const getDrafts = () => api.get('/incidents/drafts').then(r => r.data)
export const getStats = (params) => api.get('/incidents/stats', { params }).then(r => r.data)
export const createIncident = (data) => api.post('/incidents', data).then(r => r.data)
export const updateIncident = (id, data) => api.put(`/incidents/${id}`, data).then(r => r.data)
export const confirmIncident = (id, data) => api.post(`/incidents/${id}/confirm`, data).then(r => r.data)
export const deleteIncident = (id) => api.delete(`/incidents/${id}`).then(r => r.data)
export const getIntel = () => api.get('/incidents/intel').then(r => r.data)
export const getSyncLogs = () => api.get('/incidents/logs').then(r => r.data)
export const getMovement = () => api.get('/incidents/movement').then(r => r.data)
export const getCellTowers = () => api.get('/celltowers').then(r => r.data)
export const getCellAnalysis = () => api.get('/celltowers/analysis').then(r => r.data)
export const getClusters = () => api.get('/incidents/clusters').then(r => r.data)

// เปิด SSE stream — เรียก onUpdate() ทุกครั้งที่ backend broadcast ว่าข้อมูลเปลี่ยน
export function subscribeIncidents(onUpdate) {
  const es = new EventSource('/api/incidents/stream')
  es.addEventListener('incidents', onUpdate)
  return es
}
