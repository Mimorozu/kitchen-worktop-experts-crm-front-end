import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAllLeads } from '../api/leads'
import { getAllJobs } from '../api/jobs'
import { logout, errorMessage } from '../api/auth'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import { todayISO, dayOf } from '../utils/leads'

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const pad = (n) => String(n).padStart(2, '0')
const isoOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`
const KIND_LABEL = { visit: 'First visit', install: 'Cabinet install', warehouse: 'Supplier warehouse visit' }

// Month grid of first visits (leads) and cabinet installs (jobs), Monday first
export default function Calendar() {
  const navigate = useNavigate()
  const [leads, setLeads] = useState([])
  const [jobs, setJobs] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), monthIndex: now.getMonth() }
  })

  useEffect(() => {
    const load = async () => {
      try {
        const [leadList, jobList] = await Promise.all([getAllLeads(), getAllJobs()])
        setLeads(leadList)
        setJobs(jobList)
      } catch (err) {
        setError(errorMessage(err, 'Failed to load the calendar'))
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

  // Every calendar entry, keyed by ISO date. Leads add first visits; jobs add cabinet installs.
  const eventsByDate = useMemo(() => {
    const map = {}
    const add = (date, event) => {
      if (!date) return
      ;(map[date] ||= []).push(event)
    }
    for (const lead of leads) {
      add(dayOf(lead.firstVisitDate), {
        key: `visit-${lead.id}`,
        kind: 'visit',
        name: lead.name,
        postcode: lead.postcode,
        date: dayOf(lead.firstVisitDate),
        time: lead.firstVisitTime,
        path: `/leads/${lead.id}`,
      })
    }
    // Supplier warehouse visits, shown in blue
    for (const lead of leads) {
      add(dayOf(lead.warehouseVisitDate), {
        key: `warehouse-${lead.id}`,
        kind: 'warehouse',
        name: lead.name,
        postcode: lead.postcode,
        date: dayOf(lead.warehouseVisitDate),
        path: `/leads/${lead.id}`,
      })
    }
    for (const job of jobs) {
      add(job.cabinetInstallDate, {
        key: `install-${job.id}`,
        kind: 'install',
        name: job.name,
        postcode: job.postcode,
        date: job.cabinetInstallDate,
        path: `/jobs/${job.id}`,
      })
    }
    return map
  }, [leads, jobs])

  const { year, monthIndex } = month
  const monthName = new Date(year, monthIndex, 1).toLocaleString('en-GB', { month: 'long', year: 'numeric' })
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  // Offset so the first cell is Monday: getDay() is Sunday=0
  const leadingBlanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const cells = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  const today = todayISO()

  // This month's entries in date order, split into the two summary boxes
  const monthPrefix = `${year}-${pad(monthIndex + 1)}`
  const monthEvents = Object.keys(eventsByDate)
    .filter((date) => date.startsWith(monthPrefix))
    .sort()
    .flatMap((date) => eventsByDate[date])
  const monthInstalls = monthEvents.filter((event) => event.kind === 'install')
  const monthVisits = monthEvents.filter((event) => event.kind === 'visit')
  const monthWarehouse = monthEvents.filter((event) => event.kind === 'warehouse')

  const shiftMonth = (delta) =>
    setMonth(({ year: y, monthIndex: m }) => {
      const next = new Date(y, m + delta, 1)
      return { year: next.getFullYear(), monthIndex: next.getMonth() }
    })

  return (
    <div>
      <Navbar onLogout={handleLogout} />
      <div className="app-body">
        <Sidebar />
        <div className="dashboard-container">
          <div className="dashboard-header">
            <h1>Calendar</h1>
          </div>

          <div className="calendar-toolbar">
            <button type="button" className="calendar-nav-btn" onClick={() => shiftMonth(-1)} aria-label="Previous month">‹</button>
            <h2 className="calendar-month">{monthName}</h2>
            <button type="button" className="calendar-nav-btn" onClick={() => shiftMonth(1)} aria-label="Next month">›</button>
          </div>

          <div className="calendar-legend" aria-hidden="true">
            <span className="calendar-legend-item"><span className="calendar-swatch calendar-swatch-visit" />First visit</span>
            <span className="calendar-legend-item"><span className="calendar-swatch calendar-swatch-install" />Cabinet install</span>
            <span className="calendar-legend-item"><span className="calendar-swatch calendar-swatch-warehouse" />Supplier warehouse visit</span>
          </div>

          {error && <p className="error">{error}</p>}
          {loading ? (
            <p className="calendar-status">Loading calendar...</p>
          ) : (
            <div className="calendar-grid">
              {WEEKDAYS.map((day) => (
                <div key={day} className="calendar-weekday">{day}</div>
              ))}
              {cells.map((day, index) => {
                if (day === null) return <div key={`blank-${index}`} className="calendar-cell calendar-cell-blank" />
                const iso = isoOf(year, monthIndex, day)
                const events = eventsByDate[iso] || []
                return (
                  <div
                    key={iso}
                    className={`calendar-cell ${iso === today ? 'calendar-cell-today' : ''}`}
                  >
                    <span className="calendar-day-number">{day}</span>
                    {events.map((event) => (
                      <button
                        key={event.key}
                        type="button"
                        className={`calendar-visit calendar-visit-${event.kind}`}
                        title={`${KIND_LABEL[event.kind]}: ${event.name}${event.postcode ? `, ${event.postcode}` : ''}`}
                        onClick={() => navigate(event.path)}
                      >
                        {event.time ? `${event.time} ` : ''}{event.name}
                      </button>
                    ))}
                  </div>
                )
              })}
            </div>
          )}

          {!loading && (
            <div className="calendar-summary">
              {[
                { title: 'Cabinet installs', tone: 'installs', items: monthInstalls, empty: 'No cabinet installs this month.' },
                { title: 'First visits', tone: 'visits', items: monthVisits, empty: 'No first visits this month.' },
                { title: 'Supplier warehouse visits', tone: 'warehouse', items: monthWarehouse, empty: 'No supplier warehouse visits this month.' },
              ].map((box) => (
                <section key={box.title} className={`calendar-agenda calendar-agenda-${box.tone}`} aria-label={box.title}>
                  <h3 className="calendar-agenda-title">{box.title}</h3>
                  {box.items.length === 0 ? (
                    <p className="calendar-status">{box.empty}</p>
                  ) : (
                    <ul className="calendar-agenda-list">
                      {box.items.map((event) => (
                        <li key={event.key}>
                          <button type="button" className={`calendar-agenda-item calendar-agenda-${event.kind}`} onClick={() => navigate(event.path)}>
                            <span className="calendar-agenda-date">
                              {new Date(`${event.date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}
                            </span>
                            <span className="calendar-agenda-name">{event.time ? `${event.time} ` : ''}{event.name}</span>
                            {event.postcode && <span className="calendar-agenda-postcode">{event.postcode}</span>}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
