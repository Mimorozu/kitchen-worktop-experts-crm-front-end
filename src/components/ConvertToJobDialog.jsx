import { useState } from 'react'
import { PAYMENT_METHODS } from '../constants'

const todayISO = () => {
  const d = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Pop-up that asks for the payment before a lead becomes a job
export default function ConvertToJobDialog({ busy, error, initialCabinetInstallDate, onCancel, onConfirm }) {
  const [paymentAmount, setPaymentAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(todayISO)
  const [paymentMethod, setPaymentMethod] = useState('')
  const [cabinetInstallDate, setCabinetInstallDate] = useState(initialCabinetInstallDate || '')

  const handleSubmit = (e) => {
    e.preventDefault()
    onConfirm({ paymentAmount: Number(paymentAmount), paymentDate, paymentMethod, cabinetInstallDate })
  }

  return (
    <div className="dialog-overlay" role="presentation">
      <form className="dialog-box" role="dialog" aria-modal="true" aria-labelledby="convert-title" onSubmit={handleSubmit}>
        <h2 id="convert-title">Convert to job</h2>
        <p className="dialog-text">Record the payment and cabinet install date. The lead will leave the lead board and become a job.</p>

        <div className="form-group">
          <label>Payment amount (£)</label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={paymentAmount}
            onChange={(e) => setPaymentAmount(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="form-group">
          <label>Payment date</label>
          <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} required />
        </div>

        <div className="form-group">
          <label htmlFor="convert-payment-method">Payment method</label>
          <select id="convert-payment-method" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} required>
            <option value="" disabled>Choose</option>
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>Cabinet install date</label>
          <input type="date" value={cabinetInstallDate} onChange={(e) => setCabinetInstallDate(e.target.value)} required />
        </div>

        {error && <p className="error">{error}</p>}

        <div className="dialog-actions">
          <button type="button" onClick={onCancel} disabled={busy}>Cancel</button>
          <button type="submit" className="convert-job-btn" disabled={busy}>
            {busy ? 'Converting...' : 'Convert to job'}
          </button>
        </div>
      </form>
    </div>
  )
}
