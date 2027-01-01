import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAllJobs } from '../api/jobs'
import { logout } from '../api/auth'
import { marginShort } from '../utils/margin'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'

// Day, month, year from a YYYY-MM-DD date, e.g. 30/12/2026
const dayMonthYear = (isoDate) => {
  const [y, m, d] = String(isoDate || '').split('-')
  return y && m && d ? `${d}/${m}/${y}` : ''
}

const money = (value) => `£${Number(value || 0).toFixed(2)}`

// Every invoiced job, newest invoice first. A job is added here when it is invoiced.
export default function History() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    const fetchJobs = async () => {
      try {
        setJobs(await getAllJobs())
      } catch {
        setError('Failed to load history')
      } finally {
        setLoading(false)
      }
    }
    fetchJobs()
  }, [])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const invoiced = useMemo(
    () => jobs.filter((j) => j.invoiceNumber).sort((a, b) => (b.invoicedAt || '').localeCompare(a.invoicedAt || '')),
    [jobs]
  )

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return invoiced
    return invoiced.filter((j) =>
      j.name?.toLowerCase().includes(term) ||
      j.reference?.includes(term) ||
      j.invoiceNumber?.toLowerCase().includes(term) ||
      j.postcode?.toLowerCase().includes(term)
    )
  }, [invoiced, search])

  if (loading) return <p className="loading">Loading history...</p>
  if (error) return <p className="error">{error}</p>

  const totalInvoiced = invoiced.reduce((sum, j) => sum + Number(j.quoteValue || 0), 0)

  return (
    <div>
      <Navbar onLogout={handleLogout} />
      <div className="app-body">
        <Sidebar />
        <div className="payments-page">
          <h1>History</h1>

          <div className="payments-summary">
            <div className="payments-box">
              <span className="payments-box-label">Jobs invoiced</span>
              <span className="payments-box-value">{invoiced.length}</span>
            </div>
            <div className="payments-box">
              <span className="payments-box-label">Total invoiced</span>
              <span className="payments-box-value">{money(totalInvoiced)}</span>
            </div>
          </div>

          <div className="dashboard-toolbar">
            <div className="payments-search">
              <input
                type="search"
                className="search-input"
                placeholder="Search name, job ref, invoice or postcode"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') setSearch('') }}
                aria-label="Search history"
              />
              {search && (
                <button type="button" className="payments-search-clear" onClick={() => setSearch('')} aria-label="Clear search">×</button>
              )}
            </div>
          </div>

          {visible.length === 0 && <p className="po-empty">No invoiced jobs yet</p>}
          <ul className="payments-list">
            {visible.map((j) => (
              <li key={j.id} className="history-row" onClick={() => navigate(`/history/${j.id}`)}>
                <span className="history-main">
                  <span className="payments-name">{j.name}</span>
                  <span className="payments-ref">Ref {j.reference}</span>
                  <span className="payments-ref">{j.invoiceNumber}</span>
                </span>
                <span className="history-side">
                  <span className="payments-amount">{money(j.quoteValue)}</span>
                  <span className={`history-margin${marginShort(j) ? "" : " history-margin-empty"}`}>{marginShort(j) ? `Margin ${marginShort(j)}` : "Margin not recorded"}</span>
                </span>
                <span className="history-date">{dayMonthYear(j.invoicedAt?.slice(0, 10))}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
