import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { getFabricators, createFabricator, updateFabricator } from '../api/fabricators'
import { logout, errorMessage } from '../api/auth'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'

const EMPTY = { name: '', contact: '', email: '', phone: '' }

// Fabricators: the companies jobs are sent to. Add them here, then assign one on each job.
export default function Fabricators() {
  const navigate = useNavigate()
  const [fabricators, setFabricators] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(EMPTY)
  const [editingId, setEditingId] = useState(null)
  const [editForm, setEditForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        setFabricators(await getFabricators())
      } catch (err) {
        setError(errorMessage(err, 'Failed to load fabricators'))
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleAdd = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const created = await createFabricator(form)
      setFabricators((list) => [...list, created].sort((a, b) => a.name.localeCompare(b.name)))
      setForm(EMPTY)
    } catch (err) {
      setError(errorMessage(err, 'Could not add the fabricator'))
    } finally {
      setBusy(false)
    }
  }

  const startEdit = (f) => {
    setEditingId(f.id)
    setEditForm({ name: f.name, contact: f.contact || '', email: f.email || '', phone: f.phone || '' })
    setError('')
  }

  const handleSaveEdit = async (id) => {
    setBusy(true)
    setError('')
    try {
      const updated = await updateFabricator(id, editForm)
      setFabricators((list) => list.map((f) => (f.id === id ? updated : f)).sort((a, b) => a.name.localeCompare(b.name)))
      setEditingId(null)
    } catch (err) {
      setError(errorMessage(err, 'Could not save the fabricator'))
    } finally {
      setBusy(false)
    }
  }

  const field = (value, onChange, props = {}) => (
    <input value={value} onChange={(e) => onChange(e.target.value)} {...props} />
  )

  return (
    <div>
      <Navbar onLogout={handleLogout} />
      <div className="app-body">
        <Sidebar />
        <div className="dashboard-container">
          <div className="dashboard-header">
            <h1>Fabricators</h1>
          </div>

          <form className="fabricator-add" onSubmit={handleAdd}>
            {field(form.name, (v) => setForm((f) => ({ ...f, name: v })), { placeholder: 'Company name', required: true, maxLength: 120, 'aria-label': 'Company name' })}
            {field(form.contact, (v) => setForm((f) => ({ ...f, contact: v })), { placeholder: 'Contact name', maxLength: 120, 'aria-label': 'Contact name' })}
            {field(form.email, (v) => setForm((f) => ({ ...f, email: v })), { placeholder: 'Email', type: 'email', 'aria-label': 'Email' })}
            {field(form.phone, (v) => setForm((f) => ({ ...f, phone: v })), { placeholder: 'Phone', maxLength: 40, 'aria-label': 'Phone' })}
            <button type="submit" className="export-quote-btn" disabled={busy}>Add fabricator</button>
          </form>

          {error && <p className="error">{error}</p>}

          <div className="table-scroll">
            <table className="leads-table fabricators-table">
              <thead>
                <tr>
                  <th>Company</th>
                  <th>Contact</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {loading && <tr><td colSpan={5} className="empty-cell">Loading...</td></tr>}
                {!loading && fabricators.length === 0 && (
                  <tr><td colSpan={5} className="empty-cell">No fabricators yet. Add one above.</td></tr>
                )}
                {fabricators.map((f) => (
                  editingId === f.id ? (
                    <tr key={f.id}>
                      <td>{field(editForm.name, (v) => setEditForm((x) => ({ ...x, name: v })), { maxLength: 120, 'aria-label': 'Company name' })}</td>
                      <td>{field(editForm.contact, (v) => setEditForm((x) => ({ ...x, contact: v })), { maxLength: 120, 'aria-label': 'Contact name' })}</td>
                      <td>{field(editForm.email, (v) => setEditForm((x) => ({ ...x, email: v })), { type: 'email', 'aria-label': 'Email' })}</td>
                      <td>{field(editForm.phone, (v) => setEditForm((x) => ({ ...x, phone: v })), { maxLength: 40, 'aria-label': 'Phone' })}</td>
                      <td>
                        <button type="button" className="export-quote-btn" disabled={busy} onClick={() => handleSaveEdit(f.id)}>Save</button>
                        <button type="button" onClick={() => setEditingId(null)} disabled={busy}>Cancel</button>
                      </td>
                    </tr>
                  ) : (
                    <tr key={f.id}>
                      <td>{f.name}</td>
                      <td data-label="Contact">{f.contact || '-'}</td>
                      <td data-label="Email">{f.email || '-'}</td>
                      <td data-label="Phone">{f.phone || '-'}</td>
                      <td className="fabricator-actions"><button type="button" onClick={() => startEdit(f)}>Edit</button></td>
                    </tr>
                  )
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
