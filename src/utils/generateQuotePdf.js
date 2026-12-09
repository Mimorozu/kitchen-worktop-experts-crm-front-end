import { jsPDF } from 'jspdf'

// Website palette (kitchen_worktop_experts_v2.0): dark text, cream background, gold accents
const NAVY = [32, 31, 28] // #201f1c, header band and total bar
const CORAL = [201, 161, 92] // #c9a15c, gold accent (kept as CORAL so the layout code is unchanged)
const CREAM = [240, 239, 236] // #f0efec
const INK = [32, 31, 28]
const MUTED = [96, 93, 86] // #605d56
const HAIRLINE = [211, 208, 199] // #d3d0c7

const MARGIN_X = 20
const PAGE_RIGHT = 190
const CONTENT_WIDTH = PAGE_RIGHT - MARGIN_X

const currency = (n) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const slugify = (name) => name.toLowerCase().replace(/\s+/g, '-')

// Loads a PNG or JPEG from the app's public folder as a data URL, for placing in the PDF
const loadPublicImage = (path) => new Promise((resolve) => {
  const img = new Image()
  img.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    canvas.getContext('2d').drawImage(img, 0, 0)
    resolve(canvas.toDataURL('image/png'))
  }
  img.onerror = () => resolve(null)
  img.src = path
})

const loadSlabImage = (slabName) => new Promise((resolve) => {
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth
    canvas.height = img.naturalHeight
    const ctx = canvas.getContext('2d')
    ctx.drawImage(img, 0, 0)
    resolve({
      dataUrl: canvas.toDataURL('image/jpeg', 0.8),
      width: img.naturalWidth,
      height: img.naturalHeight
    })
  }
  img.onerror = () => resolve(null)
  img.src = `/slabs/${slugify(slabName)}.webp`
})

// Small coral accent mark used before section labels, echoing the app's own section-dot motif.
const sectionLabel = (doc, text, x, y) => {
  doc.setFillColor(...CORAL)
  doc.rect(x, y - 3, 2.2, 2.2, 'F')
  doc.setFont(undefined, 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...MUTED)
  doc.text(text.toUpperCase(), x + 5, y)
}

export async function generateQuotePdf({ lead, slabName, finish, thickness, quantity, subtotal, vat, total }) {
  const slabImage = await loadSlabImage(slabName)
  const logo = await loadPublicImage('/kwe-logo.png')

  const doc = new jsPDF()

  // Header band
  doc.setFillColor(...NAVY)
  doc.rect(0, 0, 210, 32, 'F')
  doc.setFillColor(...CORAL)
  doc.rect(0, 32, 210, 1.2, 'F')

  if (logo) doc.addImage(logo, 'PNG', MARGIN_X, 6, 20, 20)

  doc.setTextColor(...CREAM)
  doc.setFont('times', 'bold')
  doc.setFontSize(19)
  doc.text('Kitchen Worktop Experts', logo ? MARGIN_X + 25 : MARGIN_X, 20)

  doc.setFont(undefined, 'normal')
  doc.setFontSize(10)
  doc.setTextColor(...CORAL)
  doc.text('QUOTE', PAGE_RIGHT, 16, { align: 'right' })
  doc.setTextColor(220, 220, 230)
  doc.setFontSize(9)
  const issueDate = new Date()
  const validUntil = new Date(issueDate.getTime() + 30 * 24 * 60 * 60 * 1000)
  doc.text(issueDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }), PAGE_RIGHT, 22, { align: 'right' })

  let y = 46

  // Customer / validity row
  sectionLabel(doc, 'Bill To', MARGIN_X, y)
  sectionLabel(doc, 'Valid Until', 130, y)

  y += 7
  doc.setFont(undefined, 'bold')
  doc.setFontSize(12)
  doc.setTextColor(...INK)
  doc.text(lead?.name || '', MARGIN_X, y)
  doc.text(validUntil.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' }), 130, y)

  y += 6
  doc.setFont(undefined, 'normal')
  doc.setFontSize(10)
  doc.setTextColor(90, 90, 100)
  const addressLines = [lead?.addressLine1, lead?.addressLine2, lead?.postcode].filter(Boolean)
  addressLines.forEach((line) => {
    doc.text(line, MARGIN_X, y)
    y += 5.2
  })

  y += 6
  doc.setDrawColor(...HAIRLINE)
  doc.line(MARGIN_X, y, PAGE_RIGHT, y)
  y += 9

  // Slab & material
  sectionLabel(doc, 'Slab & Material', MARGIN_X, y)
  y += 6

  const boxX = MARGIN_X
  const boxY = y
  const boxW = CONTENT_WIDTH
  const boxH = slabImage ? Math.min(boxW * (slabImage.height / slabImage.width), 70) : 40

  doc.setDrawColor(...HAIRLINE)
  doc.roundedRect(boxX, boxY, boxW, boxH, 2, 2, 'S')

  if (slabImage) {
    const scale = Math.min(boxW / slabImage.width, boxH / slabImage.height)
    const drawW = slabImage.width * scale
    const drawH = slabImage.height * scale
    const offsetX = boxX + (boxW - drawW) / 2
    const offsetY = boxY + (boxH - drawH) / 2
    doc.addImage(slabImage.dataUrl, 'JPEG', offsetX, offsetY, drawW, drawH)
  } else {
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text('No image available', boxX + boxW / 2, boxY + boxH / 2, { align: 'center' })
  }

  y = boxY + boxH + 9

  const specRows = [
    ['Slab', slabName],
    ['Finish', finish],
    ['Thickness', thickness],
    ['Quantity', String(quantity)]
  ]
  const specColWidth = boxW / specRows.length
  specRows.forEach(([label, value], i) => {
    const specX = boxX + i * specColWidth
    doc.setFont(undefined, 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...MUTED)
    doc.text(label.toUpperCase(), specX, y)
    doc.setFont(undefined, 'bold')
    doc.setFontSize(12)
    doc.setTextColor(...INK)
    doc.text(String(value), specX, y + 6)
  })

  y += 14
  doc.setDrawColor(...HAIRLINE)
  doc.line(MARGIN_X, y, PAGE_RIGHT, y)
  y += 9

  // Price breakdown
  sectionLabel(doc, 'Price Breakdown', MARGIN_X, y)
  y += 8

  // Breakdown lists the three work items by name only; only the subtotal and VAT carry figures.
  // Markup is included in the subtotal but not shown.
  const priceRows = [
    ['Slab supply', null],
    ['Fabrication', null],
    ['Installation', null],
    ['Subtotal (ex. VAT)', subtotal],
    ['VAT (20%)', vat]
  ]
  priceRows.forEach(([label, value]) => {
    doc.setFont(undefined, 'normal')
    doc.setFontSize(10.5)
    doc.setTextColor(...INK)
    doc.text(label, MARGIN_X, y)
    if (value !== null) doc.text(currency(value), PAGE_RIGHT, y, { align: 'right' })
    y += 5.5
    doc.setDrawColor(240, 240, 244)
    doc.line(MARGIN_X, y - 2, PAGE_RIGHT, y - 2)
  })

  y += 5

  // Total bar
  const totalBarH = 14
  doc.setFillColor(...NAVY)
  doc.roundedRect(MARGIN_X, y, CONTENT_WIDTH, totalBarH, 2, 2, 'F')
  doc.setFont(undefined, 'bold')
  doc.setFontSize(10)
  doc.setTextColor(220, 220, 230)
  doc.text('TOTAL INC. VAT', MARGIN_X + 6, y + totalBarH / 2 + 1.2, { baseline: 'middle' })
  doc.setFontSize(15)
  doc.setTextColor(...CORAL)
  doc.text(currency(total), PAGE_RIGHT - 6, y + totalBarH / 2 + 1.5, { align: 'right', baseline: 'middle' })

  // Footer
  doc.setDrawColor(...HAIRLINE)
  doc.line(MARGIN_X, 280, PAGE_RIGHT, 280)
  doc.setFont(undefined, 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...MUTED)
  doc.text('This quote is valid for 30 days from the date above. Prices exclude any additional site works.', MARGIN_X, 286)
  doc.text('Thank you for choosing Kitchen Worktop Experts.', MARGIN_X, 291)

  const safeName = (lead?.name || 'quote').replace(/[^a-z0-9]+/gi, '-').toLowerCase()
  doc.save(`quote-${safeName}-${new Date().toISOString().slice(0, 10)}.pdf`)
}
