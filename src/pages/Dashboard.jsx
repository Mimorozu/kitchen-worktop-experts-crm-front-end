import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAllLeads } from '../api/leads'
import { logout } from '../api/auth'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import { STATUSES } from '../constants'
import LeadRow from '../components/LeadRow'
import { isDue, ageLabel } from '../utils/leads'


export default function Dashboard() {
  const [leads, setLeads] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortKey, setSortKey] = useState('createdAt')
  const [sortDir, setSortDir] = useState('desc')
  const navigate = useNavigate()

  useEffect(() => {
    const fetchLeads = async () => {
      try {
        const data = await getAllLeads()
        setLeads(data)
      } catch {
        setError('Failed to load leads')
      } finally {
        setLoading(false)
      }
    }
    fetchLeads()
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleSort = (key) => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDir('asc')
    }
  }

  // Converted leads are jobs now, so they leave the lead board
  const boardLeads = useMemo(() => leads.filter((l) => l.status !== 'Converted'), [leads])

  const visibleLeads = useMemo(() => {
    const term = search.trim().toLowerCase()
    let result = boardLeads.filter((lead) => {
      const matchesTerm = !term ||
        lead.name?.toLowerCase().includes(term) ||
        lead.email?.toLowerCase().includes(term) ||
        lead.postcode?.toLowerCase().includes(term)
      const matchesStatus = !statusFilter || lead.status === statusFilter
      return matchesTerm && matchesStatus
    })

    result = [...result].sort((a, b) => {
      const av = a[sortKey] ?? ''
      const bv = b[sortKey] ?? ''
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })

    return result
  }, [boardLeads, search, statusFilter, sortKey, sortDir])

  const dueCount = useMemo(() => boardLeads.filter(isDue).length, [boardLeads])

  const sortIndicator = (key) => (sortKey === key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '')

  if (loading) return <p className="loading">Loading leads...</p>
  if (error) return <p className="error">{error}</p>

  return (
    <div>
      <Navbar onLogout={handleLogout} />
      <div className="app-body">
        <Sidebar />
        <div className="dashboard-container">
          <div className="dashboard-header">
            <h1>Leads</h1>
            <div className="dashboard-header-actions">
              <button onClick={() => navigate('/leads/new')}>+ New Lead</button>
            </div>
          </div>

          <div className="dashboard-toolbar">
            <input
              type="text"
              className="search-input"
              placeholder="Search name, email, postcode..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            {dueCount > 0 && (
              <span className="due-badge">{dueCount} follow-up{dueCount > 1 ? 's' : ''} due</span>
            )}
          </div>

          <div className="table-scroll">
            <table className="leads-table">
              <thead>
                <tr>
                  <th className="lead-avatar-col" aria-label="Photo"></th>
                  <th className="sortable" onClick={() => handleSort('name')}>Name{sortIndicator('name')}</th>
                  <th>Job</th>
                  <th className="sortable" onClick={() => handleSort('status')}>Status{sortIndicator('status')}</th>
                  <th>To do</th>
                  <th className="sortable" onClick={() => handleSort('createdAt')}>Age{sortIndicator('createdAt')}</th>
                </tr>
              </thead>
              <tbody>
                {visibleLeads.map((lead) => (
                  <LeadRow key={lead.id} lead={lead} onOpen={(id) => navigate(`/leads/${id}`)}>
                    <td>
                      {/* New leads need an appointment; the to-do clears once the status moves on */}
                      {lead.status === 'New' && <span className="todo-tag">Book appointment</span>}
                    </td>
                    <td className="lead-date-col" title={new Date(lead.createdAt).toLocaleDateString('en-GB')}>{ageLabel(lead.createdAt)}</td>
                  </LeadRow>
                ))}
                {visibleLeads.length === 0 && (
                  <tr>
                    <td colSpan={7} className="empty-cell">No leads match your filters.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
