import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAllJobs } from '../api/jobs'
import { logout } from '../api/auth'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import LeadRow from '../components/LeadRow'
import JobTodos from '../components/JobTodos'

import { JOB_STATUSES } from '../constants'
import { isCabinetInstallConfirmed, countdownLabel } from '../utils/leads'

// Day, month, year from a YYYY-MM-DD date, e.g. 30/12/2026, for hover text
const dayMonthYear = (isoDate) => {
  const [y, m, d] = String(isoDate || '').split('-')
  return y && m && d ? `${d}/${m}/${y}` : ''
}

export default function Jobs() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [sortKey, setSortKey] = useState('cabinetInstallDate')
  const [sortDir, setSortDir] = useState('asc')
  const navigate = useNavigate()

  useEffect(() => {
    const fetchJobs = async () => {
      try {
        setJobs(await getAllJobs())
      } catch {
        setError('Failed to load jobs')
      } finally {
        setLoading(false)
      }
    }
    fetchJobs()
  }, [])

  // Reloads the jobs so every pill is worked out from the saved dates
  const reloadJobs = async () => {
    setJobs(await getAllJobs())
  }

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

  const sortIndicator = (key) => (sortKey === key ? (sortDir === 'asc' ? ' ▲' : ' ▼') : '')

  const visibleJobs = useMemo(() => {
    const term = search.trim().toLowerCase()
    const matching = jobs.filter((job) => {
      const matchesTerm = !term ||
        job.name?.toLowerCase().includes(term) ||
        job.email?.toLowerCase().includes(term) ||
        job.postcode?.toLowerCase().includes(term)
      // Invoiced jobs leave this list and live in History
      const matchesStatus = statusFilter ? job.status === statusFilter : job.status !== 'Invoiced'
      return matchesTerm && matchesStatus
    })

    // Jobs without a value for the sort key always go last, whichever direction is chosen
    return [...matching].sort((a, b) => {
      const av = a[sortKey] ?? ''
      const bv = b[sortKey] ?? ''
      if (av === '' || bv === '') return av === '' ? (bv === '' ? 0 : 1) : -1
      if (av < bv) return sortDir === 'asc' ? -1 : 1
      if (av > bv) return sortDir === 'asc' ? 1 : -1
      return 0
    })
  }, [jobs, search, statusFilter, sortKey, sortDir])

  if (loading) return <p className="loading">Loading jobs...</p>
  if (error) return <p className="error">{error}</p>

  return (
    <div>
      <Navbar onLogout={handleLogout} />
      <div className="app-body">
        <Sidebar />
        <div className="dashboard-container">
          <div className="dashboard-header">
            <h1>Jobs</h1>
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
              <option value="">All job statuses</option>
              {JOB_STATUSES.filter((s) => s !== 'Invoiced').map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {actionError && <p className="error">{actionError}</p>}

          <div className="table-scroll">
            <table className="leads-table jobs-table">
              <thead>
                <tr>
                  <th className="lead-avatar-col" aria-label="Photo"></th>
                  <th className="sortable" onClick={() => handleSort('name')}>Name{sortIndicator('name')}</th>
                  <th>Job</th>
                  <th className="sortable" onClick={() => handleSort('cabinetInstallDate')}>Cabinet install{sortIndicator('cabinetInstallDate')}</th>
                  <th className="sortable" onClick={() => handleSort('templateDate')}>Template{sortIndicator('templateDate')}</th>
                  <th className="sortable" onClick={() => handleSort('installDate')}>Install{sortIndicator('installDate')}</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleJobs.map((lead) => (
                  <LeadRow
                    key={lead.id}
                    lead={lead}
                    onOpen={(id) => navigate(`/jobs/${id}`)}
                    details={<span className="lead-sub lead-ref">Ref {lead.reference}</span>}
                    hideStatus
                    jobLine={lead.phone}
                  >
                    <td className="lead-date-col" data-label="Cabinet" title={dayMonthYear(lead.cabinetInstallDate)}>{isCabinetInstallConfirmed(lead) ? 'Completed' : countdownLabel(lead.cabinetInstallDate)}</td>
                    <td className="lead-date-col" data-label="Template" title={dayMonthYear(lead.templateDate)}>{lead.templateDone ? 'Completed' : countdownLabel(lead.templateDate)}</td>
                    <td className="lead-date-col" data-label="Install" title={dayMonthYear(lead.installDate)}>{lead.installDone ? 'Completed' : countdownLabel(lead.installDate)}</td>
                    <td className="job-actions-cell" onClick={(e) => e.stopPropagation()}>
                      <JobTodos job={lead} onSaved={reloadJobs} onError={setActionError} />
                    </td>
                  </LeadRow>
                ))}
                {visibleJobs.length === 0 && (
                  <tr>
                    <td colSpan={7} className="empty-cell">No jobs match your filters.</td>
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
