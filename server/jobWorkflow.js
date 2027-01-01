// Lead and job rules for the mock API. Leads stop at Converted; a job takes over from there.

export const LEAD_STATUSES = ['New', 'First Visit Booked', 'Quoted', 'Converted', 'Lost']
export const JOB_STATUSES = ['Booked', 'Templated', 'Invoiced']
export const CHECKLIST_FIELDS = ['orderPlaced', 'slabReceived', 'templateDone', 'cuttingDone']
export const MATERIAL_FIELDS = ['materialName', 'materialThickness', 'materialFinish', 'quantity']
// How a job was paid. Payments are always taken in full.
export const PAYMENT_METHODS = ['Card', 'Bank transfer', 'Cash', 'Cheque']

// Allowed job status moves. Each status also lists itself, so saving without a change is allowed.
export const JOB_TRANSITIONS = {
  Booked: ['Booked', 'Templated'],
  Templated: ['Templated', 'Invoiced'],
  Invoiced: ['Invoiced']
}

const FIRST_INVOICE_NUMBER = 185
const INVOICE_PREFIX = 'KWEI-'

// KWEI-0185 style, from the sequence value
export const formatInvoiceNumber = (n) => `${INVOICE_PREFIX}${String(n).padStart(4, '0')}`

// Next number after the highest one issued across all jobs
export const nextInvoiceNumber = (jobs) => {
  const issued = jobs.map((j) => j.invoiceNumber).filter(Boolean)
  if (issued.length === 0) return formatInvoiceNumber(FIRST_INVOICE_NUMBER)
  const highest = Math.max(...issued.map((n) => Number(n.slice(INVOICE_PREFIX.length))))
  return formatInvoiceNumber(highest + 1)
}

// Returns an error message if the lead can't be converted, otherwise null.
// A lead needs a quote value before it becomes a job.
export const checkConvert = (lead) => {
  if (lead.status === 'Converted') return 'This lead has already been converted to a job'
  if (!(Number(lead.quoteValue) > 0)) return 'Set a quote value before converting'
  // The job takes its material details from the lead, so these must be filled in first
  if (!(lead.selectedMaterial || lead.material)) return 'Enter the material before converting'
  if (!lead.materialThickness) return 'Enter the thickness before converting'
  if (!lead.materialFinish) return 'Enter the finish before converting'
  if (!(Number(lead.quantity) > 0)) return 'Enter the quantity before converting'
  return null
}

// A full payment: an amount above zero, a date (YYYY-MM-DD) and a method.
export const checkPayment = (payment) => {
  if (!(Number(payment?.paymentAmount) > 0)) return 'Enter the payment amount'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(payment?.paymentDate || ''))) return 'Enter the payment date'
  if (!PAYMENT_METHODS.includes(payment?.paymentMethod)) return 'Choose how the payment was made'
  return null
}

// Cabinet install date is required when a lead becomes a job (YYYY-MM-DD)
const isISODate = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))
export const checkConversionDates = (body) => {
  if (!isISODate(body?.cabinetInstallDate)) return 'Enter the cabinet install date'
  return null
}

// Purchase order numbers: PO000062 style, counting up from 62
export const formatPurchaseOrderNumber = (n) => `PO${String(n).padStart(6, '0')}`

// A purchase order needs the name of the company the job goes to.
export const checkPurchaseOrder = (body) => {
  const name = typeof body?.subcontractor === 'string' ? body.subcontractor.trim() : ''
  if (!name) return 'Enter the subcontractor name'
  if (name.length > 120) return 'Subcontractor name is too long'
  return null
}

// A fabricator needs a name. Contact, email and phone are optional but must look right when given.
export const checkFabricator = (body) => {
  const str = (v) => (typeof v === 'string' ? v.trim() : '')
  const name = str(body?.name)
  if (!name) return 'Enter the fabricator name'
  if (name.length > 120) return 'Fabricator name is too long'
  const email = str(body?.email)
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address'
  if (str(body?.contact).length > 120) return 'Contact name is too long'
  if (str(body?.phone).length > 40) return 'Phone number is too long'
  return null
}

// Email to the fabricator once a cabinet install is confirmed. Null when there is nothing to send.
export const buildInstallCompletedEmail = (job, fabricator) => {
  if (!fabricator?.email) return null
  const address = [job.addressLine1, job.addressLine2, job.postcode].filter(Boolean).join(', ')
  const lines = [
    `Hi ${fabricator.contact || fabricator.name},`,
    '',
    `I can confirm the cabinets for job ${job.reference} have been installed and are ready for template.`,
    '',
    `Customer: ${job.name}`,
    `Address: ${address}`,
    `Telephone: ${job.phone || '-'}`,
    '',
    'Thank you,',
    'Kitchen Worktop Experts'
  ]
  return {
    to: fabricator.email,
    subject: `Cabinet install completed: job ${job.reference}`,
    text: lines.join('\n')
  }
}

// Returns an error message if a lead's status can't be set by a plain lead update, otherwise null.
export const checkLeadStatus = (lead, nextStatus) => {
  if (nextStatus === undefined || nextStatus === lead.status) return null
  if (!LEAD_STATUSES.includes(nextStatus)) return `Unknown status ${nextStatus}`
  if (lead.status === 'Converted') return 'A converted lead is now a job. Change the job instead'
  if (nextStatus === 'Converted') return 'Use Convert to job to convert a lead'
  return null
}

// Checks a job update. `existing` is the stored job, `changes` the fields being written.
// Returns { error } or { data }, where data holds any extra fields to set (invoice number when invoiced).
export const checkJobUpdate = (existing, changes, jobs) => {
  const from = existing.status
  const to = changes.status ?? from

  if (from !== to && !JOB_TRANSITIONS[from]?.includes(to)) {
    return { error: `A ${from} job cannot move to ${to}` }
  }
  if (changes.quoteValue !== undefined && changes.quoteValue !== existing.quoteValue) {
    return { error: 'The quote is locked once the lead is converted to a job' }
  }
  // Material details are fixed when the job is created
  const materialChanged = MATERIAL_FIELDS.some((f) => changes[f] !== undefined && String(changes[f]) !== String(existing[f] ?? ''))
  if (materialChanged) return { error: 'The material details are locked once the lead is converted to a job' }

  const paymentChanged = ['paymentAmount', 'paymentDate', 'paymentMethod'].some((f) => changes[f] !== undefined && String(changes[f]) !== String(existing[f] ?? ''))
  if (paymentChanged && from === 'Invoiced') return { error: 'The payment is locked once the job is invoiced' }
  if (changes.paymentMethod !== undefined && changes.paymentMethod !== '' && !PAYMENT_METHODS.includes(changes.paymentMethod)) {
    return { error: 'Choose how the payment was made' }
  }

  const data = {}
  // A payment recorded on the job also marks it paid, so it can be invoiced
  if (paymentChanged && changes.paymentDate) data.paidAt = changes.paymentDate
  if (to === 'Invoiced' && from !== 'Invoiced') {
    if (!(changes.paidAt || existing.paidAt)) return { error: 'Record the full payment before invoicing' }
    data.invoiceNumber = nextInvoiceNumber(jobs)
    data.invoicedAt = new Date().toISOString()
  }
  return { data }
}
