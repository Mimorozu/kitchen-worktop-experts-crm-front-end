import { useState } from 'react'

// Pop-up opened from the cabinet install alert: confirm the date, or move it to another day
export default function CabinetInstallDialog({ job, busy, error, onClose, onConfirm, onReschedule }) {
  const [newDate, setNewDate] = useState(job.cabinetInstallDate || '')

  return (
    <div className="dialog-overlay" role="presentation" onClick={onClose}>
      <div className="dialog-box" role="dialog" aria-modal="true" aria-labelledby="cabinet-install-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="cabinet-install-title">Cabinet install today</h2>
        <p className="dialog-text">{job.name} · Ref {job.reference}</p>

        <div className="dialog-option">
          <p className="dialog-text">The install is going ahead as planned.</p>
          <button type="button" className="job-alert-btn" onClick={onConfirm} disabled={busy}>
            Confirm install
          </button>
        </div>

        <div className="dialog-option">
          <p className="dialog-text">Or move the cabinet install to another day. This also updates the job card.</p>
          <div className="dialog-change-row">
            <div className="form-group dialog-date">
              <label htmlFor="new-cabinet-install-date">New cabinet install date</label>
              <input
                id="new-cabinet-install-date"
                type="date"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
              />
            </div>
            <button
              type="button"
              className="dialog-change-btn"
              onClick={() => onReschedule(newDate)}
              disabled={busy || !newDate || newDate === job.cabinetInstallDate}
            >
              Change date
            </button>
          </div>
        </div>

        {error && <p className="error">{error}</p>}

        <div className="dialog-actions">
          <button type="button" className="dialog-close-btn" onClick={onClose} disabled={busy}>Close</button>
        </div>
      </div>
    </div>
  )
}
