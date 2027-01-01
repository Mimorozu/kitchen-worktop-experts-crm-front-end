import { useState, useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getLead, updateLead, deleteLead, addLeadActivity, uploadLeadPhoto, deleteLeadPhoto } from '../api/leads'
import { convertLead } from '../api/jobs'
import ConvertToJobDialog from '../components/ConvertToJobDialog'
import Navbar from '../components/Navbar'
import Sidebar from '../components/Sidebar'
import JobCalculator from '../components/JobCalculator'
import MiniCalendar from '../components/MiniCalendar'
import SelectedMaterialField from '../components/SelectedMaterialField'
import { MATERIAL_THICKNESS_OPTIONS, MATERIAL_FINISH_OPTIONS } from '../constants'
import { logout, errorMessage } from '../api/auth'
import { STATUSES, SOURCES } from '../constants'

// Pause after typing before a field is saved
const AUTOSAVE_DELAY_MS = 800

const formatDateTime = (iso) =>
  new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

// Date inputs need yyyy-mm-dd; the API returns full ISO timestamps
const dateOnly = (iso) => (iso ? String(iso).slice(0, 10) : '')

const buildForm = (data) => ({
  name: data.name || '',
  email: data.email || '',
  phone: data.phone || '',
  addressLine1: data.addressLine1 || '',
  addressLine2: data.addressLine2 || '',
  postcode: data.postcode || '',
  size: data.size || '',
  material: data.material || '',
  quartzStyle: data.quartzStyle || '',
  kitchenColour: data.kitchenColour || '',
  kitchenStyle: data.kitchenStyle || '',
  floorColour: data.floorColour || '',
  handleColour: data.handleColour || '',
  wallColour: data.wallColour || '',
  specialFeatures: data.specialFeatures || '',
  budget: data.budget || '',
  notes: data.notes || '',
  status: data.status || 'New',
  quoteValue: data.quoteValue || '',
  lostReason: data.lostReason || '',
  paidAt: dateOnly(data.paidAt),
  orderPlaced: Boolean(data.orderPlaced),
  slabReceived: Boolean(data.slabReceived),
  templateDone: Boolean(data.templateDone),
  cuttingDone: Boolean(data.cuttingDone),
  warehouseVisitDate: dateOnly(data.warehouseVisitDate),
  selectedMaterial: data.selectedMaterial || '',
  materialThickness: data.materialThickness || '',
  materialFinish: data.materialFinish || '',
  quantity: data.quantity ?? '',
  firstVisitDate: dateOnly(data.firstVisitDate),
  firstVisitTime: data.firstVisitTime || '',
  templateDate: dateOnly(data.templateDate),
  installDate: dateOnly(data.installDate),
  kitchenInstallDate: dateOnly(data.kitchenInstallDate),
  source: data.source || 'Website'
})

export default function LeadDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [lead, setLead] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [noteText, setNoteText] = useState('')
  const timers = useRef({})
  const [addingNote, setAddingNote] = useState(false)
  const [converting, setConverting] = useState(false)
  const [convertBusy, setConvertBusy] = useState(false)
  const [convertError, setConvertError] = useState('')
  // Kitchen details start collapsed to keep the form short
  const [kitchenOpen, setKitchenOpen] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [form, setForm] = useState(buildForm({}))

  useEffect(() => {
    const fetchLead = async () => {
      try {
        const data = await getLead(id)
        setLead(data)
        setForm(buildForm(data))
      } catch {
        setError('Failed to load lead')
      } finally {
        setLoading(false)
      }
    }
    fetchLead()
  }, [id])

  // Dates save straight away, like the job page. Text and number fields save when they are left (handleFieldBlur).
  const handleChange = (e) => {
    const { name, value, type } = e.target
    setForm((f) => ({ ...f, [name]: value }))
    if (type === 'date') saveField(name, value)
  }

  const scheduleSave = (name, value) => {
    clearTimeout(timers.current[name])
    timers.current[name] = setTimeout(() => saveField(name, value), AUTOSAVE_DELAY_MS)
  }

  // Dropdown fields save immediately on change, same as the Kanban board's drag-drop,
  // instead of waiting for the separate Edit/Save Changes flow.
  const handleDropdownChange = async (e) => {
    const { name, value } = e.target
    const prevValue = form[name]
    setError('')
    setForm((f) => ({ ...f, [name]: value }))
    setLead((l) => ({ ...l, [name]: value }))
    try {
      const updated = await updateLead(id, { [name]: value })
      setLead((l) => ({ ...l, ...updated }))
    } catch (err) {
      setForm((f) => ({ ...f, [name]: prevValue }))
      setLead((l) => ({ ...l, [name]: prevValue }))
      setError(errorMessage(err, `Failed to update ${name}`))
    }
  }

  // Turns this lead into a job and opens the job. The server checks the lead can be converted.
  // Shows the payment pop-up. The lead is only converted once the payment is confirmed.
  // Shows the payment pop-up. The lead is only converted once the payment is confirmed.
  const handleConvertToJob = () => {
    setConvertError('')
    setConverting(true)
  }

  const handleConfirmConvert = async (payment) => {
    setConvertBusy(true)
    setConvertError('')
    try {
      const job = await convertLead(id, payment)
      navigate(`/jobs/${job.id}`)
    } catch (err) {
      setConvertError(errorMessage(err, 'Could not convert to job'))
      setConvertBusy(false)
    }
  }

  // Saves one field when the user leaves it. Unchanged values are not sent; a rejected value is put back.
  const saveField = async (name, value) => {
    const saved = buildForm(lead)[name]
    if (value === saved) return
    setError('')
    try {
      const updated = await updateLead(id, { [name]: value })
      // Only the stored lead is updated here, so keys typed while this request ran are not overwritten
      setLead((l) => ({ ...l, ...updated }))
      // The server can change the status itself (first visit date), so show what it stored
      if (updated.status) setForm((f) => ({ ...f, status: updated.status }))
    } catch (err) {
      // Put the field back only if the user has not typed something new since
      setForm((f) => (f[name] === value ? { ...f, [name]: saved } : f))
      setError(errorMessage(err, `Failed to save ${name}`))
    }
  }

  // Leaving a field saves it straight away, without waiting for the pause
  const handleFieldBlur = (e) => {
    const { name, value } = e.target
    clearTimeout(timers.current[name])
    saveField(name, value)
  }

  const handleMaterialChange = (e) => {
    const value = e.target.value
    setForm((f) => ({ ...f, selectedMaterial: value }))
    scheduleSave('selectedMaterial', value)
  }

  const handleDelete = async () => {
    if (!window.confirm('Are you sure you want to delete this lead?')) return
    try {
      await deleteLead(id)
      navigate('/')
    } catch {
      setError('Failed to delete lead')
    }
  }

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const handleAddNote = async () => {
    if (!noteText.trim()) return
    setAddingNote(true)
    try {
      const entry = await addLeadActivity(id, noteText.trim())
      setLead((l) => ({ ...l, activityLog: [...(l.activityLog || []), entry] }))
      setNoteText('')
    } catch {
      setError('Failed to add note')
    } finally {
      setAddingNote(false)
    }
  }

  const handlePhotoSelect = async (e) => {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setUploading(true)
    try {
      const photo = await uploadLeadPhoto(id, file)
      setLead((l) => ({ ...l, photos: [...(l.photos || []), photo] }))
    } catch {
      setError('Failed to upload photo')
    } finally {
      setUploading(false)
    }
  }

  const handlePhotoDelete = async (photoId) => {
    try {
      await deleteLeadPhoto(id, photoId)
      setLead((l) => ({ ...l, photos: l.photos.filter((p) => p.id !== photoId) }))
    } catch {
      setError('Failed to delete photo')
    }
  }

  if (loading) return <p className="loading">Loading...</p>
  if (!lead && error) return <p className="error">{error}</p>

  return (
    <div>
      <Navbar onLogout={handleLogout} />
      <div className="app-body">
      <Sidebar />
      <div className="detail-layout">
      <div className="form-container">
        <div className="detail-header">
          <div>
            <h1>{lead.name}</h1>
            {lead.referenceNumber && (
              <div className="reference-number">Ref #{lead.referenceNumber}</div>
            )}
          </div>
          <div className="detail-header-actions">
            <span className={`status-badge status-${form.status.toLowerCase().replace(/\s+/g, "-")}`}>
              {form.status}
            </span>
            {form.status !== 'Converted' && (
              <button type="button" className="convert-job-btn" onClick={handleConvertToJob}>
                <span className="convert-job-icon" aria-hidden="true">↻</span>
                Convert to job
              </button>
            )}
          </div>
        </div>

        {lead.status === 'Converted' && (
          <div className="converted-banner">
            <span>This lead is now a job.</span>
            <button type="button" onClick={() => navigate(`/jobs/${lead.jobId}`)}>Open job</button>
          </div>
        )}

        <h2 className="form-section-title">Customer Details</h2>
        <div className="form-grid">
        <div className="form-group">
          <label>Received</label>
          <input
            disabled
            value={`${new Date(lead.createdAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}${lead.userId === null ? ' · from website' : lead.userId ? ' · added in CRM' : ''}`}
          />
        </div>
        <div className="form-group">
          <label>Name</label>
          <input name="name" value={form.name} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Email</label>
          <input name="email" type="email" value={form.email} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Phone</label>
          <input name="phone" value={form.phone} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Address Line 1</label>
          <input name="addressLine1" value={form.addressLine1} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Address Line 2</label>
          <input name="addressLine2" value={form.addressLine2} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Postcode</label>
          <input name="postcode" value={form.postcode} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>
        </div>

        <h2 className="form-section-title">
          <button
            type="button"
            className="section-toggle"
            aria-expanded={kitchenOpen}
            aria-controls="kitchen-details"
            onClick={() => setKitchenOpen((open) => !open)}
          >
            Kitchen Details
            <span className={`section-chevron${kitchenOpen ? ' is-open' : ''}`} aria-hidden="true" />
          </button>
        </h2>
        {kitchenOpen && (
        <div className="form-grid" id="kitchen-details">
        <div className="form-group">
          <label>Size</label>
          <select name="size" value={form.size} onChange={handleDropdownChange}>
            <option value="Small">Small</option>
            <option value="Medium">Medium</option>
            <option value="Large">Large</option>
          </select>
        </div>

        <div className="form-group">
          <label>Material</label>
          <select name="material" value={form.material} onChange={handleDropdownChange}>
            <option value="Quartz">Quartz</option>
            <option value="Granite">Granite</option>
            <option value="Porcelain">Porcelain</option>
          </select>
        </div>

        <div className="form-group">
          <label>Kitchen Style</label>
          <input name="kitchenStyle" value={form.kitchenStyle} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Kitchen Colour</label>
          <input name="kitchenColour" value={form.kitchenColour} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Floor Colour</label>
          <input name="floorColour" value={form.floorColour} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Handle Colour</label>
          <input name="handleColour" value={form.handleColour} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Wall Colour</label>
          <input name="wallColour" value={form.wallColour} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Slab Design</label>
          <input name="quartzStyle" value={form.quartzStyle} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Budget</label>
          <input name="budget" value={form.budget} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group form-group-full">
          <label>Special Features</label>
          <input name="specialFeatures" value={form.specialFeatures} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>
        </div>
        )}

        <h2 className="form-section-title">Dates</h2>
        <div className="form-grid">
        <div className="form-group">
          <label>Cabinet Install</label>
          <input name="kitchenInstallDate" type="date" value={form.kitchenInstallDate} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        </div>

        <h2 className="form-section-title">Material</h2>
        <div className="form-grid">
        <div className="form-group">
          <label>Material <span className="required-mark" aria-hidden="true">*</span></label>
          <SelectedMaterialField
            value={form.selectedMaterial}
            onChange={handleMaterialChange}
            onSave={(value) => {
              clearTimeout(timers.current.selectedMaterial)
              saveField('selectedMaterial', value)
            }}
          />
        </div>

        <div className="form-group">
          <label>Thickness <span className="required-mark" aria-hidden="true">*</span></label>
          <select name="materialThickness" value={form.materialThickness} onChange={handleDropdownChange}>
            <option value="">Select thickness</option>
            {MATERIAL_THICKNESS_OPTIONS.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>Finish <span className="required-mark" aria-hidden="true">*</span></label>
          <select name="materialFinish" value={form.materialFinish} onChange={handleDropdownChange}>
            <option value="">Select finish</option>
            {MATERIAL_FINISH_OPTIONS.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>Quantity <span className="required-mark" aria-hidden="true">*</span></label>
          <input name="quantity" type="number" min="0" value={form.quantity} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>
        </div>

        <h2 className="form-section-title">Result</h2>
        <div className="form-grid">
        <div className="form-group">
          <label>Status</label>
          <select name="status" value={form.status} onChange={handleDropdownChange} disabled={form.status === 'Converted'}>
            {STATUSES.map(s => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label>First Visit</label>
          <input name="firstVisitDate" type="date" value={form.firstVisitDate} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>First Visit time</label>
          <input name="firstVisitTime" type="time" value={form.firstVisitTime} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>

        <div className="form-group">
          <label>Source</label>
          <select name="source" value={form.source} onChange={handleDropdownChange}>
            {SOURCES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>

        {form.status === 'Lost' && (
          <div className="form-group form-group-full">
            <label>Reason lost</label>
            <input name="lostReason" value={form.lostReason} onChange={handleChange} onBlur={handleFieldBlur} />
          </div>
        )}

        <div className="form-group">
          <label>Supplier Warehouse Visit</label>
          <input name="warehouseVisitDate" type="date" value={form.warehouseVisitDate} onChange={handleChange} onBlur={handleFieldBlur} />
        </div>


        <div className="form-group form-group-full">
          <label>Notes</label>
          <textarea name="notes" value={form.notes} onChange={handleChange} onBlur={handleFieldBlur} rows={4} />
        </div>
        </div>

        {converting && (
          <ConvertToJobDialog
            busy={convertBusy}
            error={convertError}
            initialCabinetInstallDate={form.kitchenInstallDate}
            onCancel={() => setConverting(false)}
            onConfirm={handleConfirmConvert}
          />
        )}

        {error && <p className="error">{error}</p>}

        <div className="form-actions">
          <button className="delete-btn" onClick={handleDelete}>Delete Lead</button>
          <button type="button" onClick={() => navigate('/')}>Back to Leads</button>
        </div>
      </div>

      <div className="detail-sidebar">
        <JobCalculator
          lead={lead}
          quoteLocked={Boolean(lead.quoteLockedAt)}
          onUseQuote={async (value, material, breakdown = {}) => {
            // Writes the quote and the calculator's material choices into the Material section
            setForm((f) => ({ ...f, quoteValue: value, ...material }))
            setError('')
            try {
              const updated = await updateLead(id, { quoteValue: value, ...material, ...breakdown })
              setLead((l) => ({ ...l, ...updated }))
            } catch (err) {
              setError(errorMessage(err, 'Failed to save the quote value'))
            }
          }}
        />

        <MiniCalendar highlightDate={form.firstVisitDate} />

        <div className="activity-panel">
          <h2>Photos &amp; Files</h2>
          <label className="photo-upload-btn">
            {uploading ? 'Uploading...' : '+ Upload photo or PDF'}
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={handlePhotoSelect}
              disabled={uploading}
              hidden
            />
          </label>
          <div className="photo-grid">
            {(lead.photos || []).map((photo) => {
              const isImage = /\.(jpe?g|png|webp)$/i.test(photo.filename)
              return (
                <div key={photo.id} className="photo-thumb">
                  <a href={photo.url} target="_blank" rel="noreferrer">
                    {isImage ? (
                      <img src={photo.url} alt={photo.filename} />
                    ) : (
                      <div className="photo-file-icon">PDF</div>
                    )}
                  </a>
                  <button
                    className="photo-remove-btn"
                    title="Remove"
                    onClick={() => handlePhotoDelete(photo.id)}
                  >
                    ×
                  </button>
                </div>
              )
            })}
            {(!lead.photos || lead.photos.length === 0) && (
              <p className="activity-empty">No photos uploaded yet.</p>
            )}
          </div>
        </div>

        <div className="activity-panel">
          <h2>Activity</h2>
          <div className="activity-add">
            <textarea
              placeholder="Add a note..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              rows={2}
            />
            <button onClick={handleAddNote} disabled={addingNote || !noteText.trim()}>
              {addingNote ? 'Adding...' : 'Add Note'}
            </button>
          </div>
          <div className="activity-log">
            {[...(lead.activityLog || [])].reverse().map((entry) => (
              <div key={entry.id} className={`activity-entry activity-${entry.type}`}>
                <div className="activity-entry-message">{entry.message}</div>
                <div className="activity-entry-time">{formatDateTime(entry.createdAt)}</div>
              </div>
            ))}
            {(!lead.activityLog || lead.activityLog.length === 0) && (
              <p className="activity-empty">No activity yet.</p>
            )}
          </div>
        </div>
      </div>
      </div>
      </div>
    </div>
  )
}