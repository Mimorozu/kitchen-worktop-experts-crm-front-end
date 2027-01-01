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
// Turnover goal for the year, shown as a ring on the Reports page
const TURNOVER_GOAL = 1000000
// Profit (margin) goal for the year, shown as a ring on the Reports page
const PROFIT_GOAL = 74000

// Monday at midnight of the week containing d (local time)
const weekStart = (d) => {
  const start = new Date(d)
  start.setHours(0, 0, 0, 0)
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return start
}

// Pie colours for lead sources; unknown sources fall back to grey
const SOURCE_COLOURS = {
  Website: '#ff6b81',
  Referral: '#5eead4',
  Phone: '#f5c451',
  'Google Ads': '#7c9cff',
  'Trade Show': '#c084fc',
  Other: '#9ca3af',
  Unknown: '#4b5563'
}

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
      // Margin on the same jobs, where a breakdown was saved with the quote
      const margin = sum(invoiced.filter((j) => (j.invoicedAt || '').startsWith(key) && j.marginAmount != null), 'marginAmount')
      months.push({ key, label, value, margin })
    }
    const maxMonth = Math.max(...months.map((m) => m.value), 1)
    const yearTurnover = months.reduce((total, m) => total + m.value, 0)
    const goalPct = Math.min((yearTurnover / TURNOVER_GOAL) * 100, 100)

    // Margin on jobs invoiced this year that have a breakdown
    const yearMargin = marginTotals(invoiced.filter((j) => (j.invoicedAt || '').startsWith(String(TURNOVER_YEAR))))
    const profitPct = Math.min((yearMargin.margin / PROFIT_GOAL) * 100, 100)

    // New leads per week for the last 8 weeks, counting this week as the last one
    const thisWeekStart = weekStart(new Date())
    const leadWeeks = []
    for (let i = 7; i >= 0; i--) {
      const start = new Date(thisWeekStart)
      start.setDate(start.getDate() - i * 7)
      const end = new Date(start)
      end.setDate(end.getDate() + 7)
      const count = leads.filter((l) => {
        const created = new Date(l.createdAt)
        return created >= start && created < end
      }).length
      leadWeeks.push({ key: start.toISOString(), count })
    }
    const leadWeekMax = Math.max(...leadWeeks.map((w) => w.count), 1)
    const leadWeekAvg = leadWeeks.reduce((t, w) => t + w.count, 0) / leadWeeks.length

    // Converted leads against all leads: count, percentage and ratio
    const convertedLeads = leads.filter((l) => l.status === 'Converted').length
    const conversionPct = leads.length ? (convertedLeads / leads.length) * 100 : 0
    const leadsPerConversion = convertedLeads ? leads.length / convertedLeads : 0

    // All leads counted by where they came from
    const sourceCounts = {}
    for (const l of leads) {
      const source = l.source || 'Unknown'
      sourceCounts[source] = (sourceCounts[source] || 0) + 1
    }
    const invoiceSources = Object.entries(sourceCounts)
      .map(([label, count]) => ({ label, count, pct: (count / leads.length) * 100, colour: SOURCE_COLOURS[label] || SOURCE_COLOURS.Other }))
      .sort((a, b) => b.count - a.count)
    // Each slice starts where the slices before it end
    const slices = invoiceSources.map((src, i) => {
      const from = invoiceSources.slice(0, i).reduce((t, x) => t + x.pct, 0)
      return `${src.colour} ${from}% ${from + src.pct}%`
    })
    const sourceGradient = slices.length ? `conic-gradient(${slices.join(', ')})` : 'rgba(255, 255, 255, 0.1)'

    return {
      invoiceSources,
      sourceGradient,
      convertedLeads,
      conversionPct,
      leadsPerConversion,
      totalLeads: leads.length,
      leadWeeks,
      leadWeekMax,
      leadWeekAvg,
      leadsThisWeek: leadWeeks[leadWeeks.length - 1].count,
      yearMargin,
      months,
      maxMonth,
      yearTurnover,
      goalPct,
      profitPct,
      profit: yearMargin.margin,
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
            <div className="stat-card goal-card">
              <div className="stat-card-label goal-label">Turnover vs goal {TURNOVER_YEAR}</div>
              <div className="goal-ring-wrap">
                <div className="goal-ring" style={{ background: `conic-gradient(#c2293f ${stats.goalPct}%, rgba(255, 255, 255, 0.1) 0)` }} />
                <div className="goal-center">
                  <span className="goal-pct">{stats.goalPct.toFixed(0)}%</span>
                  <span className="goal-sub">{currency(stats.yearTurnover)} of {currency(TURNOVER_GOAL)}</span>
                </div>
              </div>
            </div>
            <div className="stat-card goal-card">
              <div className="stat-card-label goal-label">Profit vs goal {TURNOVER_YEAR}</div>
              <div className="goal-ring-wrap">
                <div className="goal-ring" style={{ background: `conic-gradient(#0f9f8a ${stats.profitPct}%, rgba(255, 255, 255, 0.1) 0)` }} />
                <div className="goal-center">
                  <span className="goal-pct">{stats.profitPct.toFixed(0)}%</span>
                  <span className="goal-sub">{currency(stats.profit)} of {currency(PROFIT_GOAL)}</span>
                </div>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-card-label">New leads this week</div>
              <div className="stat-card-value">{stats.leadsThisWeek}</div>
              <div className="stat-card-sub">avg {stats.leadWeekAvg.toFixed(1)} a week, last 8 weeks</div>
              <div className="lead-week-bars" title="New leads per week, last 8 weeks">
                {stats.leadWeeks.map((w, i) => (
                  <div
                    key={w.key}
                    className={`lead-week-bar${i === stats.leadWeeks.length - 1 ? ' lead-week-bar-current' : ''}`}
                    title={`${w.count} ${w.count === 1 ? 'lead' : 'leads'}`}
                    style={{ height: `${(w.count / stats.leadWeekMax) * 100}%` }}
                  />
                ))}
              </div>
            </div>
            <div className="stat-card goal-card">
              <div className="stat-card-label goal-label">Leads converted</div>
              <div className="goal-ring-wrap">
                <div className="goal-ring" style={{ background: `conic-gradient(#5eead4 ${stats.conversionPct}%, rgba(255, 255, 255, 0.1) 0)` }} />
                <div className="goal-center">
                  <span className="goal-pct">{stats.convertedLeads}</span>
                  <span className="goal-sub">
                    {stats.convertedLeads
                      ? `${stats.conversionPct.toFixed(0)}% · 1 : ${stats.leadsPerConversion.toFixed(1)}`
                      : 'None converted yet'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="report-panels">
            <div className="report-panel report-panel-wide">
              <h2>Turnover by month, {TURNOVER_YEAR}</h2>
              <div className="turnover-legend"><span className="turnover-swatch" /> Turnover <span className="turnover-swatch turnover-swatch-margin" /> Margin</div>
              <div className="turnover-chart">
                {stats.months.map((m) => (
                  <div className="turnover-col" key={m.key}>
                    <span className="turnover-value">
                      <span className="turnover-amount">{m.value ? currency(m.value) : ''}</span>
                      <span className="turnover-amount turnover-amount-margin">{m.margin ? currency(m.margin) : ''}</span>
                    </span>
                    <div className="turnover-bar-area">
                      <div className="turnover-pair">
                        <div className="turnover-bar" title={`Turnover ${currency(m.value)}`} style={{ height: `${(m.value / stats.maxMonth) * 100}%` }} />
                        <div className="turnover-bar turnover-bar-margin" title={`Margin ${currency(m.margin)}`} style={{ height: `${(m.margin / stats.maxMonth) * 100}%` }} />
                      </div>
                    </div>
                    <span className="turnover-label">{m.label}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="report-panel">
              <h2>Leads by source</h2>
              <div className="source-pie-wrap">
                <div className="source-pie" style={{ background: stats.sourceGradient }} title="Leads by source" />
                <ul className="source-legend">
                  {stats.invoiceSources.map((src) => (
                    <li key={src.label}>
                      <span className="source-swatch" style={{ background: src.colour }} />
                      {src.label} <strong>{src.count}</strong> ({src.pct.toFixed(0)}%)
                    </li>
                  ))}
                  {stats.invoiceSources.length === 0 && <li className="activity-empty">No leads yet</li>}
                </ul>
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
