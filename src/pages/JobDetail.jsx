import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { getJob, updateJob, createPurchaseOrder } from '../api/jobs'
import { marginLabel } from '../utils/margin'
import JobTodos from '../components/JobTodos'
import { getFabricators } from '../api/fabricators'
import { logout, errorMessage } from '../api/auth'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import { generateInvoicePdf } from '../utils/generateInvoicePdf'
import { generatePurchaseOrderPdf } from '../utils/generatePurchaseOrderPdf'
import { addressOf } from '../utils/leads'
import { PAYMENT_METHODS } from '../constants'


// Day, month, year from a YYYY-MM-DD date, e.g. 30/12/2026
const dayMonthYear = (isoDate) => {
  const [y, m, d] = String(isoDate || '').split('-')
  return y && m && d ? `${d}/${m}/${y}` : ''
}

const statusClass = (status) => `status-badge status-${status.toLowerCase().replace(/\s+/g, '-')}`

export default function JobDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [job, setJob] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [fabricators, setFabricators] = useState([])
  const [poSubcontractor, setPoSubcontractor] = useState('')
  const [poBusy, setPoBusy] = useState(false)
  const [poError, setPoError] = useState('')

  // Fabricator list for the assignment dropdown
  useEffect(() => {
    getFabricators().then(setFabricators).catch(() => setFabricators([]))
  }, [])

  // Reloads the job after a to-do pill saves, so the dates and pills show the new values
  const reloadJob = async () => {
    setJob(await getJob(id))
  }

  useEffect(() => {
    const fetchJob = async () => {
      try {
        setJob(await getJob(id))
      } catch {
        setError('Failed to load job')
      } finally {
        setLoading(false)
      }
    }
    fetchJob()
  }, [id])

  // Saves the full payment: amount, date and how it was paid
  const handleSavePayment = (e) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    save({ paymentAmount: Number(form.get('amount')), paymentDate: form.get('date'), paymentMethod: form.get('method') })
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  // Records a purchase order on the job, then downloads it
  const handleCreatePo = async (e) => {
    e.preventDefault()
    setPoBusy(true)
    setPoError('')
    try {
      const po = await createPurchaseOrder(id, { subcontractor: poSubcontractor })
      setJob((j) => ({ ...j, purchaseOrders: [...(j.purchaseOrders || []), po] }))
      setPoSubcontractor('')
      generatePurchaseOrderPdf(job, po)
    } catch (err) {
      setPoError(errorMessage(err, 'Could not create the purchase order'))
    } finally {
      setPoBusy(false)
    }
  }

  // Saves right away, and puts the old values back if the server refuses the change
  const save = async (changes) => {
    const previous = job
    setError('')
    setJob((j) => ({ ...j, ...changes }))
    try {
      const updated = await updateJob(id, changes)
      setJob((j) => ({ ...j, ...updated }))
    } catch (err) {
      setJob(previous)
      setError(errorMessage(err, 'Failed to save the job'))
    }
  }

  if (loading) return <p className="loading">Loading job...</p>
  if (!job) return <p className="error">{error || 'Job not found'}</p>

  const invoiced = Boolean(job.invoiceNumber)
  const addressLine = [addressOf(job), job.postcode].filter(Boolean).join(', ')

  return (
    <div>
      <Navbar onLogout={handleLogout} />
      <div className="app-body">
        <Sidebar />
        <div className="detail-layout">
          <div className="form-container">
            <div className="job-reference">Ref {job.reference}</div>
            <div className="detail-header">
              <div>
                <h1>{job.name}</h1>
                {/* Customer details sit straight under the name, as plain text */}
                <div className="job-customer">
                  {addressLine && <div className="job-address-line">{addressLine}</div>}
                  {job.phone && <div>{job.phone}</div>}
                  {job.email && <div>{job.email}</div>}
                </div>
              </div>
              <div className="job-header-side">
                {job.status !== 'Booked' && job.status !== 'Templated' && <span className={statusClass(job.status)}>{job.status}</span>}
                <div className="job-header-facts">
              <div className="form-group">
                  <label>Quote value</label>
                  <div className="job-fact-value">£{Number(job.quoteValue).toFixed(2)}</div>
                  <div className="job-fact-note">{marginLabel(job)}</div>
                </div>
              <div className="form-group job-fact-full">
                  <label>Payment</label>
                  <div className="job-fact-value">
                    {job.paidAt ? `£${Number(job.paymentAmount).toFixed(2)} on ${dayMonthYear(job.paymentDate)}${job.paymentMethod ? ` by ${job.paymentMethod}` : ''}` : 'Not recorded'}
                  </div>
                </div>
                  </div>
              </div>
            </div>

            {error && <p className="error">{error}</p>}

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
              <div className="job-facts-stack">
                <div className="form-group">
                  <label>First visit</label>
                  <input
                    value={job.firstVisitDate ? `${job.firstVisitDate.split('-').reverse().join('/')}${job.firstVisitTime ? ` at ${job.firstVisitTime}` : ''}` : 'Not recorded'}
                    disabled
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="cabinet-install-date">Cabinet install date</label>
                  <div className="job-date-row">
                    <input
                      id="cabinet-install-date"
                      type="date"
                      value={job.cabinetInstallDate || ''}
                      onChange={(e) => save({ cabinetInstallDate: e.target.value })}
                    />
                    <JobTodos job={job} only={['cabinet']} showDone onSaved={reloadJob} onError={setError} />
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="job-template-date">Template date</label>
                  <div className="job-date-row">
                    <input
                      id="job-template-date"
                      type="date"
                      value={job.templateDate || ''}
                      onChange={(e) => save({ templateDate: e.target.value })}
                    />
                    <JobTodos job={job} only={['template', 'templateDay']} showDone onSaved={reloadJob} onError={setError} />
                  </div>
                </div>
                <div className="form-group">
                  <label htmlFor="job-install-date">Install date</label>
                  <div className="job-date-row">
                    <input
                      id="job-install-date"
                      type="date"
                      value={job.installDate || ''}
                      onChange={(e) => save({ installDate: e.target.value })}
                    />
                    <JobTodos job={job} only={['install']} showDone onSaved={reloadJob} onError={setError} />
                  </div>
                </div>
              </div>
              <div className="job-todo-pills">
                <JobTodos job={job} only={['invoice']} onSaved={reloadJob} onError={setError} onInvoiced={() => navigate('/jobs')} />
              </div>
              <div className="form-group">
                <label htmlFor="job-fabricator">Fabricator</label>
                <select
                  id="job-fabricator"
                  value={job.fabricatorId || ''}
                  onChange={(e) => save({ fabricatorId: e.target.value || null })}
                >
                  <option value="">Not assigned</option>
                  {fabricators.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <h2 className="form-section-title">Payment</h2>
            <form
              key={`${job.paidAt}-${job.paymentAmount}-${job.paymentMethod}`}
              className="payment-form"
              onSubmit={handleSavePayment}
            >
              <div className="form-grid">
                <div className="form-group">
                  <label htmlFor="pay-amount">Amount paid (£)</label>
                  <input id="pay-amount" name="amount" type="number" min="0.01" step="0.01" required disabled={invoiced}
                    defaultValue={job.paymentAmount || job.quoteValue || ''} />
                </div>
                <div className="form-group">
                  <label htmlFor="pay-date">Date paid</label>
                  <input id="pay-date" name="date" type="date" required disabled={invoiced} defaultValue={job.paymentDate || ''} />
                </div>
                <div className="form-group">
                  <label htmlFor="pay-method">Method</label>
                  <select id="pay-method" name="method" required disabled={invoiced} defaultValue={job.paymentMethod || ''}>
                    <option value="" disabled>Choose</option>
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
              </div>
              {invoiced ? (
                <p className="po-empty">Locked once invoiced</p>
              ) : (
                <button type="submit" className="export-quote-btn">{job.paidAt ? 'Update payment' : 'Record payment'}</button>
              )}
            </form>

            <h2 className="form-section-title">Invoice</h2>
            <div className="form-grid">
              <div className="form-group">
                <label>Invoice number</label>
                <input value={job.invoiceNumber || 'Not invoiced yet'} disabled />
              </div>
              <div className="form-group">
                <label>Invoiced on</label>
                <input value={invoiced ? new Date(job.invoicedAt).toLocaleDateString('en-GB') : ''} disabled />
              </div>
            </div>
            <button type="button" className="export-quote-btn" onClick={() => generateInvoicePdf(job)}>
              Download invoice PDF
            </button>

            <div className="detail-actions">
              <Link to="/jobs">Back to Jobs</Link>
              <Link to={`/leads/${job.leadId}`}>View lead</Link>
            </div>
          </div>

          <aside className="job-aside" aria-label="Purchase orders">
            <div className="job-aside-card">
              <h2 className="form-section-title">Purchase orders</h2>
              <form onSubmit={handleCreatePo}>
                <div className="form-group">
                  <label htmlFor="po-subcontractor">Subcontractor</label>
                  <input
                    id="po-subcontractor"
                    value={poSubcontractor}
                    onChange={(e) => setPoSubcontractor(e.target.value)}
                    placeholder="Company name"
                    maxLength={120}
                    required
                  />
                </div>
                {poError && <p className="error">{poError}</p>}
                <button type="submit" className="export-quote-btn" disabled={poBusy}>
                  {poBusy ? 'Creating...' : 'Create purchase order'}
                </button>
              </form>

              <ul className="po-list">
                {(job.purchaseOrders || []).length === 0 && <li className="po-empty">No purchase orders yet</li>}
                {[...(job.purchaseOrders || [])].reverse().map((po) => (
                  <li key={po.id} className="po-item">
                    <div className="po-head">
                      <span className="po-number">{po.number}</span>
                      <span className="po-date">{new Date(po.createdAt).toLocaleDateString('en-GB')}</span>
                    </div>
                    <div className="po-sub">{po.subcontractor}</div>
                    <button type="button" className="po-download" onClick={() => generatePurchaseOrderPdf(job, po)}>
                      Download PDF
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
