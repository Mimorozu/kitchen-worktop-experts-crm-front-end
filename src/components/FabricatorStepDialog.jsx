import { useState } from 'react'

// Pop-up for a job step done with the fabricator. With `step.dateOnly`, it only asks for the date.
// Otherwise it asks to confirm the step was done, or to move it to another day.
export default function FabricatorStepDialog({ job, step, busy, error, onClose, onConfirm, onReschedule }) {
  const [newDate, setNewDate] = useState(job[step.dateField] || '')
  // Steps that also set the install day take it here, starting from the current install day
  const [installDate, setInstallDate] = useState(job.installDate || '')

  const dateRow = (
    <div className="dialog-change-row">
      <div className="form-group dialog-date">
        <label htmlFor="new-step-date">{step.dateLabel}</label>
        <input
          id="new-step-date"
          type="date"
          value={newDate}
          onChange={(e) => setNewDate(e.target.value)}
        />
      </div>
      <button
        type="button"
        className="dialog-change-btn"
        onClick={() => onReschedule(newDate)}
        disabled={busy || !newDate || (!step.dateOnly && newDate === job[step.dateField])}
      >
        {step.dateOnly ? step.saveLabel : 'Change date'}
      </button>
    </div>
  )

  return (
    <div className="dialog-overlay" role="presentation" onClick={onClose}>
      <div className="dialog-box" role="dialog" aria-modal="true" aria-labelledby="step-title" onClick={(e) => e.stopPropagation()}>
        <h2 id="step-title">{step.title}</h2>
        <p className="dialog-text">{job.name} · Ref {job.reference}</p>

        {step.dateOnly ? (
          <div className="dialog-option">
            <p className="dialog-text">Ask the fabricator for the template day, then enter it here. This also updates the job card.</p>
            {dateRow}
          </div>
        ) : (
          <>
            <div className="dialog-option">
              <p className="dialog-text">{step.doneText}</p>
              {step.withInstallDate && (
                <div className="form-group dialog-date">
                  <label htmlFor="confirm-install-date">Install day</label>
                  <input
                    id="confirm-install-date"
                    type="date"
                    value={installDate}
                    onChange={(e) => setInstallDate(e.target.value)}
                  />
                </div>
              )}
              <button
                type="button"
                className="job-alert-btn"
                onClick={() => onConfirm(installDate)}
                disabled={busy || (step.withInstallDate && !installDate)}
              >
                {step.confirmLabel}
              </button>
            </div>

            <div className="dialog-option">
              <p className="dialog-text">Or move it to another day. This also updates the job card.</p>
              {dateRow}
            </div>
          </>
        )}

        {error && <p className="error">{error}</p>}

        <div className="dialog-actions">
          <button type="button" className="dialog-close-btn" onClick={onClose} disabled={busy}>Close</button>
        </div>
      </div>
    </div>
  )
}
