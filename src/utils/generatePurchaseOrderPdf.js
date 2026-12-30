import { jsPDF } from 'jspdf'

// Purchase order to the subcontractor for one job. Carries no prices: the subcontract cost is agreed separately.

const NAVY = [26, 26, 46]
const CORAL = [233, 69, 96]
const INK = [40, 40, 48]
const MUTED = [140, 140, 152]
const HAIRLINE = [225, 225, 230]

// Company contact lines under the header. The mobile number is shown directly under the email.
const COMPANY_EMAIL = 'info@kitchenworktopexperts.co.uk'
const COMPANY_MOBILE = '07389 185 503'

const MARGIN_X = 20
const PAGE_RIGHT = 190

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })

export function generatePurchaseOrderPdf(job, po) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })

  doc.setFont(undefined, 'bold')
  doc.setFontSize(20)
  doc.setTextColor(...NAVY)
  doc.text('Kitchen Worktop Experts', MARGIN_X, 26)
  doc.setFont(undefined, 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...MUTED)
  doc.text('kitchenworktopexperts.co.uk', MARGIN_X, 32)
  doc.text(COMPANY_EMAIL, MARGIN_X, 38)
  doc.text(COMPANY_MOBILE, MARGIN_X, 44)

  doc.setFont(undefined, 'bold')
  doc.setFontSize(16)
  doc.setTextColor(...CORAL)
  doc.text('PURCHASE ORDER', PAGE_RIGHT, 26, { align: 'right' })
  doc.setFont(undefined, 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...INK)
  doc.text(`PO no: ${po.number}`, PAGE_RIGHT, 33, { align: 'right' })
  doc.text(`Date: ${formatDate(po.createdAt || new Date())}`, PAGE_RIGHT, 39, { align: 'right' })
  doc.text(`Job ref: ${job.reference}`, PAGE_RIGHT, 45, { align: 'right' })

  doc.setDrawColor(...HAIRLINE)
  doc.line(MARGIN_X, 52, PAGE_RIGHT, 52)

  // Supplier and fitting address side by side
  doc.setFont(undefined, 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...MUTED)
  doc.text('SUPPLIER', MARGIN_X, 62)
  doc.text('FIT AT', 110, 62)
  doc.setFont(undefined, 'normal')
  doc.setTextColor(...INK)
  doc.text(String(po.subcontractor), MARGIN_X, 69)

  const site = [job.name, job.addressLine1, job.addressLine2, job.postcode, job.phone].filter(Boolean)
  site.forEach((line, i) => doc.text(String(line), 110, 69 + i * 6))

  // Job details
  const tableTop = 100
  doc.setFillColor(...NAVY)
  doc.rect(MARGIN_X, tableTop, PAGE_RIGHT - MARGIN_X, 9, 'F')
  doc.setFont(undefined, 'bold')
  doc.setFontSize(9)
  doc.setTextColor(255, 255, 255)
  doc.text('Item', MARGIN_X + 4, tableTop + 6)
  doc.text('Detail', PAGE_RIGHT - 4, tableTop + 6, { align: 'right' })

  const rows = [
    ['Material', job.materialName || '-'],
    ['Finish', job.materialFinish || '-'],
    ['Thickness', job.materialThickness || '-'],
    ['Quantity', job.quantity === '' || job.quantity == null ? '-' : `${job.quantity} ${Number(job.quantity) === 1 ? 'slab' : 'slabs'}`],
    ['Cabinet install', job.cabinetInstallDate ? formatDate(job.cabinetInstallDate) : 'To be confirmed'],
    ['Fitting date', job.installDate ? formatDate(job.installDate) : 'To be confirmed']
  ]
  let y = tableTop + 16
  doc.setFontSize(10)
  rows.forEach(([label, value]) => {
    doc.setFont(undefined, 'bold')
    doc.setTextColor(...INK)
    doc.text(label, MARGIN_X + 4, y)
    doc.setFont(undefined, 'normal')
    doc.text(String(value), PAGE_RIGHT - 4, y, { align: 'right' })
    doc.setDrawColor(...HAIRLINE)
    doc.line(MARGIN_X, y + 3, PAGE_RIGHT, y + 3)
    y += 10
  })

  doc.setFont(undefined, 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...MUTED)
  doc.text('Please quote the PO number and job ref on your invoice.', MARGIN_X, y + 8)

  doc.setDrawColor(...HAIRLINE)
  doc.line(MARGIN_X, 280, PAGE_RIGHT, 280)
  doc.setFontSize(8)
  doc.text('Kitchen Worktop Experts', MARGIN_X, 286)

  doc.save(`purchase-order-${po.number}.pdf`)
}
