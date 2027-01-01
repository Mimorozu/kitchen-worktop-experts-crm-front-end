import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { getJob } from '../api/jobs'
import { getFabricators } from '../api/fabricators'
import { logout } from '../api/auth'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import { generateInvoicePdf } from '../utils/generateInvoicePdf'
import { addressOf } from '../utils/leads'

// Day, month, year from a YYYY-MM-DD date, e.g. 30/12/2026
const dayMonthYear = (isoDate) => {
  const [y, m, d] = String(isoDate || '').split('-')
  return y && m && d ? `${d}/${m}/${y}` : ''
}

// A read-only copy of a job for invoiced jobs: same layout as the job page, nothing can be changed
export default function InvoiceView() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [job, setJob] = useState(null)
  const [fabricators, setFabricators] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchJob = async () => {
      try {
        const [loaded, list] = await Promise.all([getJob(id), getFabricators().catch(() => [])])
        setJob(loaded)
        setFabricators(list)
      } catch {
        setError('Failed to load job')
      } finally {
        setLoading(false)
      }
    }
    fetchJob()
  }, [id])

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  if (loading) return <p className="loading">Loading job...</p>
  if (!job) return <p className="error">{error || 'Job not found'}</p>

  const addressLine = [addressOf(job), job.postcode].filter(Boolean).join(', ')
  const fabricatorName = fabricators.find((f) => f.id === job.fabricatorId)?.name || ''

  return (
    <div>
      <Navbar onLogout={handleLogout} />
      <div className="app-body">
        <Sidebar />
        <div className="detail-layout">
          <div className="form-container">
            <div className="invoice-number-top">Invoice {job.invoiceNumber}</div>
            <div className="invoice-date-top">Invoiced {job.invoicedAt ? new Date(job.invoicedAt).toLocaleDateString('en-GB') : ''}</div>
            <div className="job-reference">Ref {job.reference}</div>
            <div className="detail-header">
              <div>
                <h1>{job.name}</h1>
                <div className="job-customer">
                  {[addressLine, job.phone, job.email].filter(Boolean).join(' · ')}
                </div>
              </div>
              <div className="job-header-side">
                <span className="status-badge status-invoiced">Invoiced</span>
                <div className="job-header-facts">
                  <div className="form-group">
                    <label>Quote value</label>
                    <div className="job-fact-value">£{Number(job.quoteValue).toFixed(2)}</div>
                  </div>
                </div>
              </div>
            </div>

            <h2 className="form-section-title">Job Details</h2>
            <div className="job-spec-card" role="group" aria-label="Material details">
              <div className="job-spec-title">
                {job.materialName || 'No material set'}
                {job.materialFinish && (
                  <>
                    <span className="job-spec-dash"> - </span>
                    <span className="job-spec-finish">{job.materialFinish}</span>
                  </>
                )}
              </div>
              <div className="job-spec-meta">
                {[
                  job.quantity !== '' && job.quantity != null ? `${job.quantity} ${Number(job.quantity) === 1 ? 'slab' : 'slabs'}` : null,
                  job.materialThickness || null
                ].filter(Boolean).join(' · ') || 'Quantity and thickness not set'}
              </div>
            </div>

            <div className="job-facts">
              <div className="form-group">
                <label>Fabricator</label>
                <input value={fabricatorName || 'Not assigned'} disabled />
              </div>
            </div>

            <h2 className="form-section-title">Payment</h2>
            <div className="form-grid">
              <div className="form-group">
                <label>Amount paid</label>
                <input value={job.paymentAmount ? `£${Number(job.paymentAmount).toFixed(2)}` : ''} disabled />
              </div>
              <div className="form-group">
                <label>Date paid</label>
                <input value={dayMonthYear(job.paymentDate)} disabled />
              </div>
              <div className="form-group">
                <label>Method</label>
                <input value={job.paymentMethod || ''} disabled />
              </div>
            </div>

            <button type="button" className="export-quote-btn" onClick={() => generateInvoicePdf(job)}>
              Download invoice PDF
            </button>

            <div className="detail-actions">
              <Link to="/history">Back to History</Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
