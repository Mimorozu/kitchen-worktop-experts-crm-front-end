import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAllJobs, updateJob } from '../api/jobs'
import { logout, errorMessage } from '../api/auth'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import LeadRow from '../components/LeadRow'
import CabinetInstallDialog from '../components/CabinetInstallDialog'
import FabricatorStepDialog from '../components/FabricatorStepDialog'

// Wording for each fabricator step pop-up
const TEMPLATE_STEP = {
  title: 'Template with fabricator',
  doneText: 'The template was done.',
  confirmLabel: 'Confirm template done + update install day',
  withInstallDate: true,
  dateField: 'templateDate',
  dateLabel: 'New template date'
}
// Template day not yet known: the fabricator gives the date, which is entered here
const TEMPLATE_DAY_STEP = {
  title: 'Template day from fabricator',
  dateField: 'templateDate',
  dateLabel: 'Template day',
  dateOnly: true,
  saveLabel: 'Save template day'
}
const INSTALL_STEP = {
  title: 'Install with fabricator',
  doneText: 'The install was done.',
  confirmLabel: 'Confirm install done',
  dateField: 'installDate',
  dateLabel: 'New install date'
}
import { JOB_STATUSES } from '../constants'
import { isCabinetInstallToday, isCabinetInstallConfirmed, isTemplateDue, isTemplateDayMissing, isReadyToInvoice, isInstallDue, countdownLabel } from '../utils/leads'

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
  // Fabricator step pop-up: the job it is open for, and which step (template or install)
  const [stepJob, setStepJob] = useState(null)
  const [stepKind, setStepKind] = useState('template')
  const [stepBusy, setStepBusy] = useState(false)
  const [stepError, setStepError] = useState('')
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
      await updateJob(job.id, changes)
      // Reload from the server so every pill is worked out from the saved dates
      setJobs(await getAllJobs())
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

  // Template and install pop-ups: confirming marks the step done, moving sets a new date
  const openStep = (job, kind) => {
    setStepError('')
    setStepKind(kind)
    setStepJob(job)
  }

  const closeStep = () => {
    setStepJob(null)
    setStepError('')
  }

  // Confirming a template also sets the install day, taken from the pop-up
  const confirmStep = async (installDate) => {
    const doneField = stepKind === 'install' ? 'installDone' : 'templateDone'
    const changes = { [doneField]: true }
    if (stepKind !== 'install' && installDate) changes.installDate = installDate
    setStepBusy(true)
    setStepError('')
    const saved = await changeJob(stepJob, changes)
    setStepBusy(false)
    if (saved) closeStep()
    else setStepError('Could not confirm')
  }

  // Invoices the job: the server assigns the invoice number and checks the payment is recorded
  const handleInvoice = async (job) => {
    if (!window.confirm('Invoice this job? This assigns an invoice number and cannot be undone.')) return
    setActionError('')
    await changeJob(job, { status: 'Invoiced' })
  }

  const rescheduleStep = async (date) => {
    const dateField = stepKind === 'install' ? 'installDate' : 'templateDate'
    setStepBusy(true)
    setStepError('')
    const saved = await changeJob(stepJob, { [dateField]: date })
    setStepBusy(false)
    if (saved) closeStep()
    else setStepError('Could not change the date')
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
                    <td className="lead-date-col" title={dayMonthYear(lead.cabinetInstallDate)}>{isCabinetInstallConfirmed(lead) ? 'Completed' : countdownLabel(lead.cabinetInstallDate)}</td>
                    <td className="lead-date-col" title={dayMonthYear(lead.templateDate)}>{lead.templateDone ? 'Completed' : countdownLabel(lead.templateDate)}</td>
                    <td className="lead-date-col" title={dayMonthYear(lead.installDate)}>{lead.installDone ? 'Completed' : countdownLabel(lead.installDate)}</td>
                    <td className="job-actions-cell" onClick={(e) => e.stopPropagation()}>
                      {isCabinetInstallToday(lead) && (
                        <button type="button" className="job-alert" onClick={() => { setAlertError(''); setAlertJob(lead) }}>
                          Call customer - confirm cabinets have been installed
                        </button>
                      )}
                      {isReadyToInvoice(lead) && (
                        <button type="button" className="job-alert" onClick={() => handleInvoice(lead)}>
                          invoice and clear
                        </button>
                      )}
                      {isTemplateDue(lead) && (
                        <button type="button" className="job-alert" onClick={() => openStep(lead, 'template')}>
                          call fabs - confirm template done + update install
                        </button>
                      )}
                      {isTemplateDayMissing(lead) && (
                        <button type="button" className="job-alert" onClick={() => openStep(lead, 'template-day')}>
                          Get template day from fabricator
                        </button>
                      )}
                      {isInstallDue(lead) && (
                        <button type="button" className="job-alert" onClick={() => openStep(lead, 'install')}>
                          call fabs - check install was done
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
      {stepJob && (
        <FabricatorStepDialog
          job={stepJob}
          step={stepKind === 'install' ? INSTALL_STEP : stepKind === 'template-day' ? TEMPLATE_DAY_STEP : TEMPLATE_STEP}
          busy={stepBusy}
          error={stepError}
          onClose={closeStep}
          onConfirm={confirmStep}
          onReschedule={rescheduleStep}
        />
      )}
    </div>
  )
}
