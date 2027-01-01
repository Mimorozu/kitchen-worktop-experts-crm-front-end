import { formatPurchaseOrderNumber } from './jobWorkflow.js'

// One random test lead, so the app has something to look at. Recreated on each server start.
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const randomDigits = (n) => Array.from({ length: n }, () => Math.floor(Math.random() * 10)).join('')
const randomTestLead = () => {
  const first = pick(['Alex', 'Sam', 'Jordan', 'Riley', 'Casey', 'Morgan', 'Taylor', 'Jamie'])
  const last = pick(['Brooks', 'Patel', 'Khan', 'Walsh', 'Green', 'Hughes', 'Kaur', 'Doyle'])
  const name = `${first} ${last}`
  return {
    id: '1',
    referenceNumber: '0065',
    name,
    email: `${first}.${last}${randomDigits(2)}@example.com`.toLowerCase(),
    phone: `07700 ${randomDigits(6)}`,
    addressLine1: `${randomDigits(2)} ${pick(['Elm Grove', 'Kings Road', 'Riverside Court', 'Northgate Street'])}`,
    addressLine2: '',
    postcode: `${pick(['SW1A', 'M1', 'B2', 'LS1'])} ${randomDigits(1)}${pick(['AA', 'AB', 'QA', 'WP'])}`,
    size: pick(['Small', 'Medium', 'Large']),
    material: pick(['Quartz', 'Granite', 'Porcelain']),
    quartzStyle: '', kitchenColour: pick(['White', 'Sage Green', 'Navy Blue', 'Anthracite Grey']),
    kitchenStyle: pick(['Shaker', 'Modern Handleless', 'Traditional']),
    floorColour: '', handleColour: '', wallColour: '', specialFeatures: '',
    budget: pick(['£2000-2500', '£3000-4000', '£5000-6000']),
    timeline: pick(['ASAP', '2 weeks', '1-2 months']),
    notes: 'Random test lead.',
    status: 'New',
    quoteValue: '', followUpDate: '', warehouseVisitDate: '', selectedMaterial: '', materialThickness: '', materialFinish: '', quantity: '', templateDate: '',
    installDate: '', kitchenInstallDate: '', source: pick(['Website', 'Referral', 'Phone']), photos: [],
    createdAt: new Date().toISOString(),
    activityLog: [{ id: 'a1', type: 'created', message: 'Lead created', createdAt: new Date().toISOString() }]
  }
}

// Two random test leads, so the app has something to look at. Recreated on each server start.
const secondTestLead = { ...randomTestLead(), id: '2', referenceNumber: '0066' }
secondTestLead.activityLog = [{ ...secondTestLead.activityLog[0], id: 'a2' }]
let leads = [randomTestLead(), secondTestLead]

let nextId = 3
let nextActivityId = 3
let nextReferenceNumber = 67
// Purchase order numbers continue from PO000062
let nextPurchaseOrderNumber = 62

export const getAll = () => leads

export const getById = (id) => leads.find((l) => l.id === id)

export const create = (data) => {
  const lead = {
    id: String(nextId++),
    referenceNumber: String(nextReferenceNumber++).padStart(4, '0'),
    name: '', email: '', phone: '', addressLine1: '', addressLine2: '', postcode: '', size: '', material: '',
    quartzStyle: '', kitchenColour: '', kitchenStyle: '', floorColour: '', handleColour: '', wallColour: '', specialFeatures: '', budget: '', timeline: '', notes: '', status: 'New',
    quoteValue: '', followUpDate: '', warehouseVisitDate: '', selectedMaterial: '', materialThickness: '', materialFinish: '', quantity: '', templateDate: '', installDate: '', kitchenInstallDate: '', source: 'Website', photos: [],
    ...data,
    createdAt: new Date().toISOString(),
    activityLog: [
      { id: `a${nextActivityId++}`, type: 'created', message: 'Lead created', createdAt: new Date().toISOString() }
    ]
  }
  leads.push(lead)
  return lead
}

export const update = (id, data) => {
  const lead = leads.find((l) => l.id === id)
  if (!lead) return null
  if (data.status && data.status !== lead.status) {
    lead.activityLog.push({
      id: `a${nextActivityId++}`,
      type: 'status',
      message: `Status changed to ${data.status}`,
      createdAt: new Date().toISOString()
    })
  }
  Object.assign(lead, data)
  return lead
}

export const remove = (id) => {
  const index = leads.findIndex((l) => l.id === id)
  if (index === -1) return false
  leads.splice(index, 1)
  return true
}

export const addActivity = (id, message) => {
  const lead = leads.find((l) => l.id === id)
  if (!lead) return null
  const entry = { id: `a${nextActivityId++}`, type: 'note', message, createdAt: new Date().toISOString() }
  lead.activityLog.push(entry)
  return entry
}

let nextPhotoId = 1

export const addPhoto = (id, { filename, url }) => {
  const lead = leads.find((l) => l.id === id)
  if (!lead) return null
  const photo = { id: `p${nextPhotoId++}`, filename, url, uploadedAt: new Date().toISOString() }
  lead.photos = [...(lead.photos || []), photo]
  return photo
}

export const removePhoto = (id, photoId) => {
  const lead = leads.find((l) => l.id === id)
  if (!lead) return null
  const photo = lead.photos?.find((p) => p.id === photoId)
  lead.photos = (lead.photos || []).filter((p) => p.id !== photoId)
  return photo || null
}

// ---- Jobs: a lead becomes a job when it converts. The job keeps its own copy of the customer details ----

let jobs = []
let nextJobId = 1
// Job reference numbers start at 000185 and count up for each conversion
let nextJobReference = 185

export const getJobs = () => jobs

export const getJobById = (id) => jobs.find((j) => j.id === id)

// Fabricators: the companies jobs are assigned to
// Test fabricator seeded so it survives API restarts (local mock only)
let fabricators = [
  { id: 'f1', name: 'test fabz ltd', contact: 'Ethan Test', email: 'mimorozu@gmail.com', phone: '07389185503' }
]
let nextFabricatorId = 2

export const getFabricators = () => fabricators

export const getFabricatorById = (id) => fabricators.find((f) => f.id === id)

const cleanFabricator = (data) => ({
  name: String(data.name || '').trim(),
  contact: String(data.contact || '').trim(),
  email: String(data.email || '').trim(),
  phone: String(data.phone || '').trim()
})

export const addFabricator = (data) => {
  const fabricator = { id: `f${nextFabricatorId++}`, ...cleanFabricator(data) }
  fabricators.push(fabricator)
  return fabricator
}

export const updateFabricator = (id, data) => {
  const fabricator = fabricators.find((f) => f.id === id)
  if (!fabricator) return null
  Object.assign(fabricator, cleanFabricator({ ...fabricator, ...data }))
  return fabricator
}

const createJobFromLead = (lead, status) => {
  const now = new Date().toISOString()
  const job = {
    id: `j${nextJobId++}`,
    leadId: lead.id,
    reference: String(nextJobReference++).padStart(6, '0'),
    name: lead.name,
    email: lead.email,
    phone: lead.phone,
    addressLine1: lead.addressLine1 || '',
    addressLine2: lead.addressLine2 || '',
    postcode: lead.postcode,
    size: lead.size || '',
    material: lead.material || '',
    selectedMaterial: lead.selectedMaterial || '',
    // Material details, set on the lead and copied to the job on conversion
    quantity: lead.quantity === '' || lead.quantity == null ? '' : Number(lead.quantity),
    materialName: lead.selectedMaterial || lead.material || '',
    materialThickness: lead.materialThickness || '',
    materialFinish: lead.materialFinish || '',
    quoteValue: Number(lead.quoteValue) || 0,
    firstVisitDate: lead.firstVisitDate || '',
    firstVisitTime: lead.firstVisitTime || '',
    costPrice: lead.costPrice ?? null,
    marginRate: lead.marginRate ?? null,
    marginAmount: lead.marginAmount ?? null,
    status,
    templateDate: lead.templateDate || '',
    installDate: lead.installDate || '',
    cabinetInstallDate: '',
    paidAt: '',
    paymentAmount: '',
    paymentDate: '',
    paymentMethod: '',
    invoiceNumber: null,
    invoicedAt: null,
    orderPlaced: false,
    slabReceived: false,
    templateDone: false,
    installDone: false,
    cuttingDone: false,
    purchaseOrders: [],
    // Test fabricator assigned automatically to every new job (local mock only)
    fabricatorId: 'f1',
    notes: '',
    createdAt: now,
    activityLog: [{ id: `a${nextActivityId++}`, type: 'created', message: 'Job created', createdAt: now }]
  }
  jobs.push(job)
  return job
}

// Converts a lead into a job. Caller checks the lead first (checkConvert).
export const convertLead = (id, payment) => {
  const lead = leads.find((l) => l.id === id)
  if (!lead) return null
  const now = new Date().toISOString()
  const job = createJobFromLead(lead, 'Booked')
  // Payment taken when the lead is converted
  job.paymentAmount = payment.paymentAmount
  job.paymentDate = payment.paymentDate
  job.paymentMethod = payment.paymentMethod
  // Full payment at conversion, so the job is paid and can be invoiced
  job.paidAt = payment.paymentDate
  // Cabinet install date confirmed at conversion; shows on the job card and the purchase order
  job.cabinetInstallDate = payment.cabinetInstallDate
  lead.activityLog.push({ id: `a${nextActivityId++}`, type: 'status', message: `Converted to job ${job.id}`, createdAt: now })
  lead.status = 'Converted'
  lead.jobId = job.id
  lead.quoteLockedAt = now
  return job
}

// Records a purchase order on a job and returns it
export const addPurchaseOrder = (jobId, { subcontractor }) => {
  const job = jobs.find((j) => j.id === jobId)
  if (!job) return null
  const po = {
    id: `po${nextPurchaseOrderNumber}`,
    number: formatPurchaseOrderNumber(nextPurchaseOrderNumber++),
    subcontractor,
    createdAt: new Date().toISOString()
  }
  job.purchaseOrders = [...(job.purchaseOrders || []), po]
  job.activityLog.push({ id: `a${nextActivityId++}`, type: 'purchase-order', message: `Purchase order ${po.number} raised for ${subcontractor}`, createdAt: po.createdAt })
  return po
}

export const updateJob = (id, changes) => {
  const job = jobs.find((j) => j.id === id)
  if (!job) return null
  if (changes.status && changes.status !== job.status) {
    job.activityLog.push({
      id: `a${nextActivityId++}`,
      type: 'status',
      message: `Status changed to ${changes.status}`,
      createdAt: new Date().toISOString()
    })
  }
  Object.assign(job, changes)
  return job
}

// Seed: leads that were already booked become jobs, so the local app matches the new model
const seedJobs = () => {
  for (const lead of leads) {
    // Older lead statuses map onto the job statuses
    const jobStatus = { Booked: 'Booked', Fitted: 'Templated', Invoiced: 'Invoiced' }[lead.status]
    if (jobStatus) {
      const status = jobStatus
      const job = createJobFromLead(lead, status)
      lead.status = 'Converted'
      lead.jobId = job.id
      lead.quoteLockedAt = lead.quoteLockedAt || new Date().toISOString()
    }
  }
}
seedJobs()
