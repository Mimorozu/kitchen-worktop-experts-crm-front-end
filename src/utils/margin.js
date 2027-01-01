// Margin helpers for jobs. Margin is ex-VAT and stored with the quote; older jobs have no breakdown.
const round2 = (n) => Math.round(n * 100) / 100

// "Margin £120.00 (10%)", or "Margin not recorded" for jobs quoted before margin was saved
export const marginLabel = (job) => {
  if (job.marginAmount == null || job.marginAmount === '') return 'Margin not recorded'
  const pct = round2(Number(job.marginRate || 0) * 100)
  return `Margin £${Number(job.marginAmount).toFixed(2)} (${pct}%)`
}

// Short form for lists: "£120 · 10%", or "" when not recorded
export const marginShort = (job) => {
  if (job.marginAmount == null || job.marginAmount === '') return ''
  return `£${Math.round(Number(job.marginAmount))} · ${round2(Number(job.marginRate || 0) * 100)}%`
}

// Margin total and margin % across jobs that have a breakdown. Margin % = margin / ex-VAT sell price.
export const marginTotals = (jobs) => {
  const recorded = jobs.filter((j) => j.marginAmount != null && j.marginAmount !== '')
  const margin = recorded.reduce((sum, j) => sum + Number(j.marginAmount), 0)
  const sell = recorded.reduce((sum, j) => sum + Number(j.costPrice || 0) + Number(j.marginAmount), 0)
  return { margin, pct: sell ? (margin / sell) * 100 : 0, count: recorded.length }
}
