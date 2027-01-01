import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAllLeads } from '../api/leads'
import { getAllJobs } from '../api/jobs'
import { logout } from '../api/auth'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import { STATUSES } from '../constants'
import { marginTotals } from '../utils/margin'
import {
  todayISO, isCabinetInstallToday, isTemplateDue, isTemplateDayMissing, isInstallDue, isReadyToInvoice, daysUntil
} from '../utils/leads'

// Year shown on the turnover chart
const TURNOVER_YEAR = 2027

const currency = (n) => `£${n.toLocaleString('en-GB', { maximumFractionDigits: 0 })}`
const sum = (items, field) => items.reduce((total, item) => total + (parseFloat(item[field]) || 0), 0)

// Day, month from a YYYY-MM-DD date, e.g. 30 Dec
const shortDate = (isoDate) => {
  const [y, m, d] = String(isoDate || '').split('-').map(Number)
  return y ? new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''
}

// The most important numbers for running the business day to day
export default function Reports() {
  const [leads, setLeads] = useState([])
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [leadData, jobData] = await Promise.all([getAllLeads(), getAllJobs()])
        setLeads(leadData)
        setJobs(jobData)
      } catch {
        setError('Failed to load reports')
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const stats = useMemo(() => {
    const thisMonth = todayISO().slice(0, 7)
    const open = leads.filter((l) => ['New', 'First Visit Booked', 'Quoted'].includes(l.status))
    const wonCount = leads.filter((l) => l.status === 'Converted').length
    const lostCount = leads.filter((l) => l.status === 'Lost').length
    const closedCount = wonCount + lostCount

    const toInvoice = jobs.filter((j) => !j.invoiceNumber)
    const invoiced = jobs.filter((j) => j.invoiceNumber)
    const receivedThisMonth = jobs.filter((j) => j.paidAt && (j.paymentDate || '').startsWith(thisMonth))

    // Jobs by stage, counting only jobs not yet invoiced
    const byStage = ['Booked', 'Templated'].map((status) => {
      const count = toInvoice.filter((j) => j.status === status).length
      return { label: status, count, pct: toInvoice.length ? (count / toInvoice.length) * 100 : 0 }
    })

    // Coming up: cabinet installs, template days and installs from today for the next 14 days
    const upcoming = []
    for (const j of jobs) {
      const items = [
        { date: j.cabinetInstallDate, type: 'Cabinet install' },
        { date: j.templateDate, type: 'Template' },
        { date: j.installDate, type: 'Install' }
      ]
      for (const item of items) {
        if (item.date && daysUntil(item.date) >= 0 && daysUntil(item.date) <= 14) {
          upcoming.push({ key: `${j.id}-${item.type}`, date: item.date, type: item.type, name: j.name, ref: j.reference })
        }
      }
    }
    upcoming.sort((a, b) => a.date.localeCompare(b.date))

    // Open to-dos across all jobs, counted as the pills on the Jobs page show them
    const todos = {
      'Call customer to confirm cabinets installed': jobs.filter(isCabinetInstallToday).length,
      'Call fabs to confirm template done': jobs.filter(isTemplateDue).length,
      'Get template day from fabricator': jobs.filter(isTemplateDayMissing).length,
      'Call fabs to check install done': jobs.filter(isInstallDue).length,
      'Invoice and clear': jobs.filter(isReadyToInvoice).length
    }

    // Turnover by month for 2027: value of jobs invoiced in each month
    const months = []
    for (let month = 0; month < 12; month++) {
      const key = `${TURNOVER_YEAR}-${String(month + 1).padStart(2, '0')}`
      const value = sum(invoiced.filter((j) => (j.invoicedAt || '').startsWith(key)), 'quoteValue')
      const label = new Date(Date.UTC(TURNOVER_YEAR, month, 1)).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })
      months.push({ key, label, value })
    }
    const maxMonth = Math.max(...months.map((m) => m.value), 1)

    // Margin on jobs invoiced this year that have a breakdown
    const yearMargin = marginTotals(invoiced.filter((j) => (j.invoicedAt || '').startsWith(String(TURNOVER_YEAR))))

    return {
      yearMargin,
      months,
      maxMonth,
      openCount: open.length,
      openValue: sum(open, 'quoteValue'),
      winRate: closedCount ? (wonCount / closedCount) * 100 : 0,
      toInvoiceCount: toInvoice.length,
      toInvoiceValue: sum(toInvoice, 'quoteValue'),
      invoicedValue: sum(invoiced, 'quoteValue'),
      receivedThisMonth: sum(receivedThisMonth, 'paymentAmount'),
      byStage,
      upcoming,
      todos
    }
  }, [leads, jobs])

  if (loading) return <p className="loading">Loading reports...</p>
  if (error) return <p className="error">{error}</p>

  const leadBars = STATUSES.map((status) => {
    const count = leads.filter((l) => l.status === status).length
    return { label: status, count, pct: leads.length ? (count / leads.length) * 100 : 0 }
  })

  return (
    <div>
      <Navbar onLogout={handleLogout} />
      <div className="app-body">
        <Sidebar />
        <div className="dashboard-container">
          <div className="dashboard-header">
            <h1>Reports</h1>
          </div>

          <div className="stat-cards">
            <div className="stat-card">
              <div className="stat-card-label">Open leads</div>
              <div className="stat-card-value">{stats.openCount}</div>
              <div className="stat-card-sub">{currency(stats.openValue)} quoted</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Win rate</div>
              <div className="stat-card-value">{stats.winRate.toFixed(0)}%</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">To invoice</div>
              <div className="stat-card-value">{currency(stats.toInvoiceValue)}</div>
              <div className="stat-card-sub">{stats.toInvoiceCount} {stats.toInvoiceCount === 1 ? 'job' : 'jobs'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Invoiced</div>
              <div className="stat-card-value">{currency(stats.invoicedValue)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Margin {TURNOVER_YEAR}</div>
              <div className="stat-card-value">{currency(stats.yearMargin.margin)}</div>
              <div className="stat-card-sub">{stats.yearMargin.count ? `${stats.yearMargin.pct.toFixed(1)}% of ex-VAT sales` : 'No margin recorded yet'}</div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">Received this month</div>
              <div className="stat-card-value">{currency(stats.receivedThisMonth)}</div>
            </div>
          </div>

          <div className="report-panels">
            <div className="report-panel report-panel-wide">
              <h2>Turnover by month, {TURNOVER_YEAR}</h2>
              <div className="turnover-chart">
                {stats.months.map((m) => (
                  <div className="turnover-col" key={m.key}>
                    <span className="turnover-value">{m.value ? currency(m.value) : ''}</span>
                    <div className="turnover-bar-area">
                      <div className="turnover-bar" style={{ height: `${(m.value / stats.maxMonth) * 100}%` }} />
                    </div>
                    <span className="turnover-label">{m.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="report-panel">
              <h2>Jobs to invoice</h2>
              <div className="bar-list">
                {stats.byStage.map((row) => (
                  <div className="bar-row" key={row.label}>
                    <span className="bar-row-label">{row.label}</span>
                    <div className="bar-track">
                      <div className={`bar-fill status-${row.label.toLowerCase()}-fill`} style={{ width: `${row.pct}%` }} />
                    </div>
                    <span className="bar-row-count">{row.count}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="report-panel">
              <h2>Open to-dos</h2>
              <ul className="report-list">
                {Object.entries(stats.todos).map(([label, count]) => (
                  <li key={label}>
                    <span>{label}</span>
                    <strong>{count}</strong>
                  </li>
                ))}
              </ul>
            </div>

            <div className="report-panel">
              <h2>Coming up (next 14 days)</h2>
              <ul className="report-list">
                {stats.upcoming.map((item) => (
                  <li key={item.key}>
                    <span>{shortDate(item.date)} · {item.type} · {item.name}</span>
                    <strong>{item.ref}</strong>
                  </li>
                ))}
                {stats.upcoming.length === 0 && <li className="activity-empty">Nothing in the next 14 days</li>}
              </ul>
            </div>

            <div className="report-panel">
              <h2>Leads by status</h2>
              <div className="bar-list">
                {leadBars.map((row) => (
                  <div className="bar-row" key={row.label}>
                    <span className="bar-row-label">{row.label}</span>
                    <div className="bar-track">
                      <div
                        className={`bar-fill status-${row.label.toLowerCase().replace(/\s+/g, '-')}-fill`}
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span className="bar-row-count">{row.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
