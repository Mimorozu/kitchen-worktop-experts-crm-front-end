import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAllJobs, updateJob } from '../api/jobs'
import { logout, errorMessage } from '../api/auth'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import LeadRow from '../components/LeadRow'
import CabinetInstallDialog from '../components/CabinetInstallDialog'
import { JOB_STATUSES } from '../constants'
import { isCabinetInstallToday, countdownLabel } from '../utils/leads'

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
  const [alertJob, setAlertJob] = useState(null)
  const [alertBusy, setAlertBusy] = useState(false)
  const [alertError, setAlertError] = useState('')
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

  // Saves a change to one job and updates its row. Returns true when saved.
  const changeJob = async (job, changes) => {
    try {
      const updated = await updateJob(job.id, changes)
      setJobs((list) => list.map((j) => (j.id === job.id ? { ...j, ...updated } : j)))
      return true
    } catch (err) {
      setActionError(errorMessage(err, 'Could not update the job'))
      return false
    }
  }

  // Cabinet install pop-up: confirming or moving the date closes it once saved
  const closeAlert = () => {
    setAlertJob(null)
    setAlertError('')
  }

  const confirmInstall = async () => {
    setAlertBusy(true)
    setAlertError('')
    const saved = await changeJob(alertJob, { cabinetInstallConfirmedFor: alertJob.cabinetInstallDate })
    setAlertBusy(false)
    if (saved) closeAlert()
    else setAlertError('Could not confirm the install')
  }

  const rescheduleInstall = async (date) => {
    setAlertBusy(true)
    setAlertError('')
    const saved = await changeJob(alertJob, { cabinetInstallDate: date })
    setAlertBusy(false)
    if (saved) closeAlert()
    else setAlertError('Could not change the date')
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
      const matchesStatus = !statusFilter || job.status === statusFilter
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
              {JOB_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>

          {actionError && <p className="error">{actionError}</p>}

          <div className="table-scroll">
            <table className="leads-table">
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
                    <td className="lead-date-col" title={dayMonthYear(lead.cabinetInstallDate)}>{countdownLabel(lead.cabinetInstallDate)}</td>
                    <td className="lead-date-col" title={dayMonthYear(lead.templateDate)}>{countdownLabel(lead.templateDate)}</td>
                    <td className="lead-date-col" title={dayMonthYear(lead.installDate)}>{countdownLabel(lead.installDate)}</td>
                    <td className="job-actions-cell" onClick={(e) => e.stopPropagation()}>
                      {isCabinetInstallToday(lead) && (
                        <button type="button" className="job-alert" onClick={() => { setAlertError(''); setAlertJob(lead) }}>
                          Confirm cabinet install
                        </button>
                      )}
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
      {alertJob && (
        <CabinetInstallDialog
          job={alertJob}
          busy={alertBusy}
          error={alertError}
          onClose={closeAlert}
          onConfirm={confirmInstall}
          onReschedule={rescheduleInstall}
        />
      )}
    </div>
  )
}
