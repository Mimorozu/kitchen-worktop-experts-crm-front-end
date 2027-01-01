import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { getAllJobs } from '../api/jobs'
import { logout } from '../api/auth'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import { PAYMENT_METHODS } from '../constants'

// Day, month, year from a YYYY-MM-DD date, e.g. 30/12/2026
const dayMonthYear = (isoDate) => {
  const [y, m, d] = String(isoDate || '').split('-')
  return y && m && d ? `${d}/${m}/${y}` : ''
}

const money = (value) => `£${Number(value || 0).toFixed(2)}`

// Ledger of every payment taken on jobs, newest first
export default function Payments() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [methodFilter, setMethodFilter] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    const fetchJobs = async () => {
      try {
        setJobs(await getAllJobs())
      } catch {
        setError('Failed to load payments')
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

  const paid = useMemo(
    () => jobs.filter((j) => j.paidAt).sort((a, b) => (b.paymentDate || '').localeCompare(a.paymentDate || '')),
    [jobs]
  )

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase()
    return paid.filter((j) => {
      const matchesTerm = !term ||
        j.name?.toLowerCase().includes(term) ||
        j.reference?.includes(term) ||
        j.invoiceNumber?.toLowerCase().includes(term)
      const matchesMethod = !methodFilter || j.paymentMethod === methodFilter
      return matchesTerm && matchesMethod
    })
  }, [paid, search, methodFilter])

  if (loading) return <p className="loading">Loading payments...</p>
  if (error) return <p className="error">{error}</p>

  const thisMonth = new Date().toISOString().slice(0, 7)
  const totalReceived = paid.reduce((sum, j) => sum + Number(j.paymentAmount || 0), 0)
  const receivedThisMonth = paid
    .filter((j) => (j.paymentDate || '').startsWith(thisMonth))
    .reduce((sum, j) => sum + Number(j.paymentAmount || 0), 0)
  const awaiting = jobs.filter((j) => !j.paidAt).length

  return (
    <div>
      <Navbar onLogout={handleLogout} />
      <div className="app-body">
        <Sidebar />
        <div className="payments-page">
          <h1>Payments</h1>

          <div className="payments-summary">
            <div className="payments-box">
              <span className="payments-box-label">Total received</span>
              <span className="payments-box-value">{money(totalReceived)}</span>
            </div>
            <div className="payments-box">
              <span className="payments-box-label">Received this month</span>
              <span className="payments-box-value">{money(receivedThisMonth)}</span>
            </div>
            <div className="payments-box">
              <span className="payments-box-label">Awaiting payment</span>
              <span className="payments-box-value">{awaiting} {awaiting === 1 ? 'job' : 'jobs'}</span>
            </div>
          </div>

          <div className="dashboard-toolbar">
            <div className="payments-search">
              <input
                type="search"
                className="search-input"
                placeholder="Search name, job ref or invoice"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') setSearch('') }}
                aria-label="Search payments"
              />
              {search && (
                <button type="button" className="payments-search-clear" onClick={() => setSearch()} aria-label="Clear search">×</button>
              )}
            </div>
            <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} aria-label="Filter by method">
              <option value="">All methods</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          {visible.length === 0 && <p className="po-empty">No payments match</p>}
          <ul className="payments-list">
            {visible.map((j) => (
              <li key={j.id} className="payments-row" onClick={() => navigate(`/jobs/${j.id}`)}>
                <span className="payments-date">{dayMonthYear(j.paymentDate)}</span>
                <span className="payments-name">
                  {j.name}
                  <span className="payments-ref">Ref {j.reference}</span>
                </span>
                <span className="payments-method">{j.paymentMethod || 'Method not set'}</span>
                <span className="payments-invoice">{j.invoiceNumber || 'Not invoiced'}</span>
                <span className="payments-amount">{money(j.paymentAmount)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
