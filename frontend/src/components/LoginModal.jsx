import { useState } from 'react'
import axios from 'axios'

export default function LoginModal({ onLogin, onClose }) {
  const [form, setForm] = useState({ username: '', password: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const { data } = await axios.post('/api/auth/login', form)
      localStorage.setItem('it_token', data.token)
      localStorage.setItem('it_user', data.username)
      onLogin(data)
    } catch (err) {
      setError(err.response?.data?.error || 'เกิดข้อผิดพลาด')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      zIndex: 9999, backdropFilter: 'blur(4px)'
    }} onClick={onClose}>
      <div style={{
        background: '#ffffff', borderRadius: 16, padding: 32, width: 340,
        boxShadow: '0 20px 60px rgba(0,0,0,0.15)', border: '1px solid #e2e8f0'
      }} onClick={e => e.stopPropagation()}>
        <div style={{ marginBottom: 24, textAlign: 'center' }}>
          <div style={{ fontSize: 28, marginBottom: 8 }}>🔐</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#1e293b' }}>เข้าสู่ระบบเจ้าหน้าที่</div>
          <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>Incident Tracker จชต.</div>
        </div>

        <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <input
            autoFocus
            value={form.username}
            onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
            placeholder="ชื่อผู้ใช้"
            style={{
              padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0',
              background: '#f8fafc', color: '#1e293b', fontSize: 13, outline: 'none'
            }}
          />
          <input
            type="password"
            value={form.password}
            onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
            placeholder="รหัสผ่าน"
            style={{
              padding: '10px 14px', borderRadius: 8, border: '1px solid #e2e8f0',
              background: '#f8fafc', color: '#1e293b', fontSize: 13, outline: 'none'
            }}
          />
          {error && (
            <div style={{ fontSize: 12, color: '#ef4444', background: '#fef2f2', padding: '8px 12px', borderRadius: 8, border: '1px solid #fecaca' }}>
              {error}
            </div>
          )}
          <button type="submit" disabled={loading} style={{
            marginTop: 4, padding: '11px 0', borderRadius: 8, border: 'none',
            background: loading ? '#e2e8f0' : '#3b82f6', color: loading ? '#94a3b8' : 'white',
            fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer', fontSize: 14
          }}>
            {loading ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
          </button>
        </form>
      </div>
    </div>
  )
}
