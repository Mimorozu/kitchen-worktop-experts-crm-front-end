// Lead helpers shared by the leads and jobs tables

export const todayISO = () => new Date().toISOString().slice(0, 10)

// Day part of a stored date. The API sends first visit dates as full timestamps (2027-01-04T00:00:00.000Z), so take the YYYY-MM-DD part to match calendar days
export const dayOf = (value) => (value ? String(value).slice(0, 10) : '')

// A lead needs a follow-up when its date has arrived and it is still open
export const isDue = (lead) =>
  lead.followUpDate && lead.followUpDate <= todayISO() && lead.status !== 'Converted' && lead.status !== 'Lost'

// Whole days from today to an ISO date (negative when it has passed), using local calendar days
export const daysUntil = (isoDate) => {
  const [y, m, d] = isoDate.split('-').map(Number)
  const target = Date.UTC(y, m - 1, d)
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((target - today) / 86400000)
}

// Countdown text for a date: "12 days", "Today", "1 day ago"
export const countdownLabel = (isoDate) => {
  if (!isoDate) return '-'
  const days = daysUntil(isoDate)
  if (days === 0) return 'Today'
  const unit = Math.abs(days) === 1 ? 'day' : 'days'
  return days > 0 ? `${days} ${unit}` : `${Math.abs(days)} ${unit} ago`
}

// Whole days since a timestamp, counted in local calendar days
export const daysOld = (isoTimestamp) => {
  const created = new Date(isoTimestamp)
  const start = Date.UTC(created.getFullYear(), created.getMonth(), created.getDate())
  const now = new Date()
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())
  return Math.round((today - start) / 86400000)
}

// Age text for a lead: "Today", "1 day", "12 days"
export const ageLabel = (isoTimestamp) => {
  if (!isoTimestamp) return '-'
  const days = daysOld(isoTimestamp)
  if (days <= 0) return 'Today'
  return `${days} ${days === 1 ? 'day' : 'days'}`
}

// A cabinet install is confirmed for the date it is on. Moving the date un-confirms it.
export const isCabinetInstallConfirmed = (job) =>
  Boolean(job.cabinetInstallDate) && job.cabinetInstallConfirmedFor === job.cabinetInstallDate

// A job needs its install confirmed: the install day is today or has passed, and it is not done yet
export const isInstallDue = (job) =>
  Boolean(job.installDate) && job.installDate <= todayISO() && !job.installDone

// A completed cabinet install with no template day yet: the template day comes from the fabricator
export const isTemplateDayMissing = (job) => isCabinetInstallConfirmed(job) && !job.templateDate

// Cabinet install, template and install are all completed, and the job is not invoiced yet
export const isReadyToInvoice = (job) =>
  isCabinetInstallConfirmed(job) && Boolean(job.templateDone) && Boolean(job.installDone) && job.status !== 'Invoiced'

// A job needs its template confirmed: the template day is today or has passed, and it is not done yet
export const isTemplateDue = (job) =>
  Boolean(job.templateDate) && job.templateDate <= todayISO() && !job.templateDone

// A job's cabinet install falls today and nobody has confirmed that date yet
export const isCabinetInstallToday = (job) =>
  Boolean(job.cabinetInstallDate) &&
  job.cabinetInstallDate === todayISO() &&
  job.cabinetInstallConfirmedFor !== job.cabinetInstallDate

// First uploaded image on the lead, used as its avatar. PDFs are skipped.
export const avatarPhoto = (lead) =>
  (lead.photos || []).find((p) => /\.(jpe?g|png|webp)$/i.test(p.filename || ''))

// Street address lines joined for display; the postcode is shown in the Job column
export const addressOf = (lead) => [lead.addressLine1, lead.addressLine2].filter(Boolean).join(', ')

// Up to two initials from the name, shown when the lead has no image
export const initials = (name = '') =>
  name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || '').join('') || '?'
