// Lead statuses. A lead stops at Converted; from then on it is a job.
export const STATUSES = ['New', 'First Visit Booked', 'Warehouse Visit Booked', 'Quoted', 'Converted', 'Lost']

// Job statuses, used on the Jobs page and job detail
export const JOB_STATUSES = ['Booked', 'Templated', 'Invoiced']

// How a job is paid. Payments are always taken in full.
export const PAYMENT_METHODS = ['Card', 'Bank transfer', 'Cash', 'Cheque']

export const SOURCES = ['Website', 'Referral', 'Phone', 'Trade Show', 'Other']

// Job checklist, shown on the job page
export const CHECKLIST_ITEMS = [
  { name: 'orderPlaced', label: 'Order placed' },
  { name: 'slabReceived', label: 'Slab received' },
  { name: 'templateDone', label: 'Template done' },
  { name: 'cuttingDone', label: 'Cutting done' }
]

// Material thickness and finish choices, set on a lead and carried to its job
export const MATERIAL_THICKNESS_OPTIONS = ['20 mm', '30 mm']
export const MATERIAL_FINISH_OPTIONS = ['Matte', 'Polished']
