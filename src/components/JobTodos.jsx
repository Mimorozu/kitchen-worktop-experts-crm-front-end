import { useState } from 'react'
import { createPortal } from 'react-dom'
import { updateJob } from '../api/jobs'
import { errorMessage } from '../api/auth'
import CabinetInstallDialog from './CabinetInstallDialog'
import FabricatorStepDialog from './FabricatorStepDialog'
import { isCabinetInstallToday, isCabinetInstallConfirmed, isTemplateDue, isTemplateDayMissing, isReadyToInvoice, isInstallDue } from '../utils/leads'

// Wording for each fabricator step pop-up
const TEMPLATE_STEP = {
  title: 'Template with fabricator',
  doneText: 'The template was done.',
  confirmLabel: 'Confirm template done + update install day',
  withInstallDate: true,
  dateField: 'templateDate',
  dateLabel: 'New template date'
}
// Template day not yet known: the fabricator gives the date, which is entered here
const TEMPLATE_DAY_STEP = {
  title: 'Template day from fabricator',
  dateField: 'templateDate',
  dateLabel: 'Template day',
  dateOnly: true,
  saveLabel: 'Save template day'
}
const INSTALL_STEP = {
  title: 'Install with fabricator',
  doneText: 'The install was done.',
  confirmLabel: 'Confirm install done',
  dateField: 'installDate',
  dateLabel: 'New install date'
}

// The to-do pills for one job, with the pop-ups that act on them. Used by the Jobs list and the job page.
// onSaved reloads the page data after a change; onError shows a failed save on the page.
// `only` limits which pills show (cabinet, template, templateDay, install, invoice). Omit it to show them all.
// `showDone` keeps finished steps visible as green, struck-through pills (used on the job card).
// `onInvoiced` runs after the job is invoiced (the job card uses it to go back to the list).
export default function JobTodos({ job, onSaved, onError, only, showDone = false, onInvoiced }) {
  const show = (key) => !only || only.includes(key)
  const [cabinetOpen, setCabinetOpen] = useState(false)
  const [cabinetBusy, setCabinetBusy] = useState(false)
  const [cabinetError, setCabinetError] = useState('')
  // Which fabricator step pop-up is open: 'template', 'template-day' or 'install'; null when closed
  const [stepKind, setStepKind] = useState(null)
  const [stepBusy, setStepBusy] = useState(false)
  const [stepError, setStepError] = useState('')

  // Saves changes to this job, then reloads. Returns true when saved.
  const save = async (changes) => {
    try {
      await updateJob(job.id, changes)
      await onSaved()
      return true
    } catch (err) {
      onError(errorMessage(err, 'Could not update the job'))
      return false
    }
  }

  const closeCabinet = () => {
    setCabinetOpen(false)
    setCabinetError('')
  }

  const closeStep = () => {
    setStepKind(null)
    setStepError('')
  }

  // Cabinet install: confirming or moving the date closes the pop-up once saved
  const confirmInstall = async () => {
    setCabinetBusy(true)
    setCabinetError('')
    const saved = await save({ cabinetInstallConfirmedFor: job.cabinetInstallDate })
    setCabinetBusy(false)
    if (saved) closeCabinet()
    else setCabinetError('Could not confirm the install')
  }

  const rescheduleInstall = async (date) => {
    setCabinetBusy(true)
    setCabinetError('')
    const saved = await save({ cabinetInstallDate: date })
    setCabinetBusy(false)
    if (saved) closeCabinet()
    else setCabinetError('Could not change the date')
  }

  // Template and install: confirming marks the step done. A template also sets the install day from the pop-up
  const confirmStep = async (installDate) => {
    const doneField = stepKind === 'install' ? 'installDone' : 'templateDone'
    const changes = { [doneField]: true }
    if (stepKind !== 'install' && installDate) changes.installDate = installDate
    setStepBusy(true)
    setStepError('')
    const saved = await save(changes)
    setStepBusy(false)
    if (saved) closeStep()
    else setStepError('Could not confirm')
  }

  const rescheduleStep = async (date) => {
    const dateField = stepKind === 'install' ? 'installDate' : 'templateDate'
    setStepBusy(true)
    setStepError('')
    const saved = await save({ [dateField]: date })
    setStepBusy(false)
    if (saved) closeStep()
    else setStepError('Could not change the date')
  }

  // Invoices the job: the server assigns the invoice number and checks the payment is recorded
  const handleInvoice = async () => {
    if (!window.confirm('Invoice this job? This assigns an invoice number and cannot be undone.')) return
    onError('')
    const saved = await save({ status: 'Invoiced' })
    if (saved && onInvoiced) onInvoiced()
  }

  const openStep = (kind) => {
    setStepError('')
    setStepKind(kind)
  }

  const stepConfig = stepKind === 'install' ? INSTALL_STEP : stepKind === 'template-day' ? TEMPLATE_DAY_STEP : TEMPLATE_STEP

  return (
    <>
      {show('cabinet') && isCabinetInstallToday(job) && (
        <button type="button" className="job-alert" onClick={() => { setCabinetError(''); setCabinetOpen(true) }}>
          Call customer - confirm cabinets have been installed
        </button>
      )}
      {show('invoice') && isReadyToInvoice(job) && (
        <button type="button" className="job-alert" onClick={handleInvoice}>
          invoice and clear
        </button>
      )}
      {show('template') && isTemplateDue(job) && (
        <button type="button" className="job-alert" onClick={() => openStep('template')}>
          call fabs - confirm template done + update install
        </button>
      )}
      {show('templateDay') && isTemplateDayMissing(job) && (
        <button type="button" className="job-alert" onClick={() => openStep('template-day')}>
          Get template day from fabricator
        </button>
      )}
      {show('install') && isInstallDue(job) && (
        <button type="button" className="job-alert" onClick={() => openStep('install')}>
          call fabs - check install was done
        </button>
      )}
      {showDone && show('cabinet') && isCabinetInstallConfirmed(job) && (
        <span className="job-alert job-alert-done">✓ Cabinets installed</span>
      )}
      {showDone && show('templateDay') && isCabinetInstallConfirmed(job) && job.templateDate && (
        <span className="job-alert job-alert-done">✓ Template day set</span>
      )}
      {showDone && show('template') && job.templateDone && (
        <span className="job-alert job-alert-done">✓ Template done</span>
      )}
      {showDone && show('install') && job.installDone && (
        <span className="job-alert job-alert-done">✓ Install done</span>
      )}
      {/* Pop-ups are drawn on the whole page, so table rows and scroll areas don't crop them */}
      {cabinetOpen && createPortal(
        <CabinetInstallDialog
          job={job}
          busy={cabinetBusy}
          error={cabinetError}
          onClose={closeCabinet}
          onConfirm={confirmInstall}
          onReschedule={rescheduleInstall}
        />,
        document.body
      )}
      {stepKind && createPortal(
        <FabricatorStepDialog
          job={job}
          step={stepConfig}
          busy={stepBusy}
          error={stepError}
          onClose={closeStep}
          onConfirm={confirmStep}
          onReschedule={rescheduleStep}
        />,
        document.body
      )}
    </>
  )
}
