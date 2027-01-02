import { useState, useEffect, useMemo } from 'react'
import { getAllLeads } from '../api/leads'
import { getAllJobs } from '../api/jobs'
import { todayISO, dayOf } from '../utils/leads'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
const pad = (n) => String(n).padStart(2, '0')
const isoOf = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`

// Small month view of first visits and cabinet installs, shown on a lead so booking can be checked in place
export default function MiniCalendar({ highlightDate }) {
  const [leads, setLeads] = useState([])
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [month, setMonth] = useState(() => {
    const base = highlightDate ? new Date(`${highlightDate}T00:00:00`) : new Date()
    return { year: base.getFullYear(), monthIndex: base.getMonth() }
  })

  useEffect(() => {
    const load = async () => {
      try {
        const [leadList, jobList] = await Promise.all([getAllLeads(), getAllJobs()])
        setLeads(leadList)
        setJobs(jobList)
      } catch {
        setLeads([])
        setJobs([])
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  // Counts per date for each kind, and the names behind them for the tooltip
  const byDate = useMemo(() => {
    const map = {}
    const add = (date, kind, name) => {
      if (!date) return
      const entry = (map[date] ||= { visits: [], installs: [], warehouse: [] })
      entry[kind].push(name)
    }
    leads.forEach((l) => add(dayOf(l.firstVisitDate), 'visits', l.name))
    leads.forEach((l) => add(dayOf(l.warehouseVisitDate), 'warehouse', l.name))
    jobs.forEach((j) => add(j.cabinetInstallDate, 'installs', j.name))
    return map
  }, [leads, jobs])

  const { year, monthIndex } = month
  const monthName = new Date(year, monthIndex, 1).toLocaleString('en-GB', { month: 'short', year: 'numeric' })
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const leadingBlanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7
  const cells = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]
  const today = todayISO()

  const shiftMonth = (delta) =>
    setMonth(({ year: y, monthIndex: m }) => {
      const next = new Date(y, m + delta, 1)
      return { year: next.getFullYear(), monthIndex: next.getMonth() }
    })

  return (
    <section className="mini-cal" aria-label="Calendar">
      <div className="mini-cal-head">
        <button type="button" className="mini-cal-nav" onClick={() => shiftMonth(-1)} aria-label="Previous month">‹</button>
        <span className="mini-cal-month">{monthName}</span>
        <button type="button" className="mini-cal-nav" onClick={() => shiftMonth(1)} aria-label="Next month">›</button>
      </div>

      {loading ? (
        <p className="mini-cal-status">Loading...</p>
      ) : (
        <div className="mini-cal-grid">
          {WEEKDAYS.map((d, i) => <div key={i} className="mini-cal-weekday">{d}</div>)}
          {cells.map((day, index) => {
            if (day === null) return <div key={`b-${index}`} className="mini-cal-cell mini-cal-blank" />
            const iso = isoOf(year, monthIndex, day)
            const entry = byDate[iso]
            const titles = entry
              ? [...entry.visits.map((n) => `First visit: ${n}`), ...entry.warehouse.map((n) => `Supplier warehouse visit: ${n}`), ...entry.installs.map((n) => `Cabinet install: ${n}`)].join('\n')
              : undefined
            const classes = ['mini-cal-cell']
            if (iso === today) classes.push('mini-cal-today')
            if (iso === highlightDate) classes.push('mini-cal-selected')
            return (
              <div key={iso} className={classes.join(' ')} title={titles}>
                <span className="mini-cal-day">{day}</span>
                {entry && (
                  <span className="mini-cal-dots">
                    {entry.visits.length > 0 && <span className="mini-cal-dot mini-cal-dot-visit" />}
                    {entry.warehouse.length > 0 && <span className="mini-cal-dot mini-cal-dot-warehouse" />}
                    {entry.installs.length > 0 && <span className="mini-cal-dot mini-cal-dot-install" />}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      )}

      <div className="mini-cal-legend">
        <span><span className="mini-cal-dot mini-cal-dot-visit" /> First visit</span>
        <span><span className="mini-cal-dot mini-cal-dot-warehouse" /> Warehouse visit</span>
        <span><span className="mini-cal-dot mini-cal-dot-install" /> Cabinet install</span>
      </div>
    </section>
  )
}
