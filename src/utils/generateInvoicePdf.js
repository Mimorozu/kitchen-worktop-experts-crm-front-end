import { jsPDF } from 'jspdf'

// Invoice for a job that has been templated. One line, no extras. Full payment is taken up front,
// so the invoice shows the balance as paid. Quote values are stored inc. VAT.

const NAVY = [26, 26, 46]
const CORAL = [233, 69, 96]
const INK = [40, 40, 48]
const MUTED = [140, 140, 152]
const HAIRLINE = [225, 225, 230]

const MARGIN_X = 20
const PAGE_RIGHT = 190
export const VAT_RATE = 0.2

const currency = (n) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

// Saves the invoice as a PDF. With `asUrl`, returns a link to the PDF instead, for showing it in the app
export function generateInvoicePdf(lead, { asUrl = false } = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const totalIncVat = Number(lead.quoteValue) || 0
  const netAmount = totalIncVat / (1 + VAT_RATE)
  const vatAmount = totalIncVat - netAmount

  doc.setFont(undefined, 'bold')
  doc.setFontSize(20)
  doc.setTextColor(...NAVY)
  doc.text('Kitchen Worktop Experts', MARGIN_X, 26)
  doc.setFont(undefined, 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...MUTED)
  doc.text('kitchenworktopexperts.co.uk', MARGIN_X, 32)

  doc.setFont(undefined, 'bold')
  doc.setFontSize(16)
  doc.setTextColor(...CORAL)
  doc.text('INVOICE', PAGE_RIGHT, 26, { align: 'right' })
  doc.setFont(undefined, 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...INK)
  doc.text(`Invoice no: ${lead.invoiceNumber || '-'}`, PAGE_RIGHT, 33, { align: 'right' })
  doc.text(`Date: ${formatDate(lead.invoicedAt || new Date())}`, PAGE_RIGHT, 39, { align: 'right' })

  doc.setDrawColor(...HAIRLINE)
  doc.line(MARGIN_X, 46, PAGE_RIGHT, 46)

  doc.setFont(undefined, 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...MUTED)
  doc.text('BILL TO', MARGIN_X, 56)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(...INK)
  const address = [lead.name, lead.addressLine1, lead.addressLine2, lead.postcode].filter(Boolean)
  address.forEach((line, i) => doc.text(String(line), MARGIN_X, 63 + i * 6))

  // Single line item
  const tableTop = 96
  doc.setFillColor(...NAVY)
  doc.rect(MARGIN_X, tableTop, PAGE_RIGHT - MARGIN_X, 9, 'F')
  doc.setFont(undefined, 'bold')
  doc.setFontSize(9)
  doc.setTextColor(255, 255, 255)
  doc.text('Description', MARGIN_X + 4, tableTop + 6)
  doc.text('Amount', PAGE_RIGHT - 4, tableTop + 6, { align: 'right' })

  const material = [lead.material, lead.size].filter(Boolean).join(', ')
  const description = `Kitchen worktop supply and fit${material ? ` (${material})` : ''}`
  doc.setFont(undefined, 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...INK)
  doc.text(description, MARGIN_X + 4, tableTop + 18)
  doc.text(currency(netAmount), PAGE_RIGHT - 4, tableTop + 18, { align: 'right' })
  doc.setDrawColor(...HAIRLINE)
  doc.line(MARGIN_X, tableTop + 24, PAGE_RIGHT, tableTop + 24)

  // Totals
  const rows = [
    ['Subtotal', currency(netAmount)],
    [`VAT (${VAT_RATE * 100}%)`, currency(vatAmount)],
    ['Total', currency(totalIncVat)],
    ['Paid in full', currency(totalIncVat)],
    ['Balance due', currency(0)]
  ]
  let y = tableTop + 34
  rows.forEach(([label, value], i) => {
    const emphasis = i === 2 || i === 4
    doc.setFont(undefined, emphasis ? 'bold' : 'normal')
    doc.setTextColor(...(emphasis ? NAVY : INK))
    doc.text(label, PAGE_RIGHT - 60, y)
    doc.text(value, PAGE_RIGHT - 4, y, { align: 'right' })
    y += 7
  })

  if (lead.paidAt) {
    doc.setFont(undefined, 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...MUTED)
    doc.text(`Payment received ${formatDate(lead.paidAt)}. Full payment is taken before the job is booked.`, MARGIN_X, y + 8)
  }

  doc.setDrawColor(...HAIRLINE)
  doc.line(MARGIN_X, 280, PAGE_RIGHT, 280)
  doc.setFontSize(8)
  doc.setTextColor(...MUTED)
  doc.text('Thank you for choosing Kitchen Worktop Experts.', MARGIN_X, 286)

  const safeName = (lead.name || 'invoice').replace(/[^a-z0-9]+/gi, '-').toLowerCase()
  if (asUrl) return doc.output('bloburl')
  doc.save(`invoice-${lead.invoiceNumber || 'draft'}-${safeName}.pdf`)
}
