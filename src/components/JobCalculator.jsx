import { useState } from 'react'
import { usePricing } from '../hooks/usePricing'
import { calculateJob } from '../utils/pricing'
import { generateQuotePdf } from '../utils/generateQuotePdf'

const currency = (n) => `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

// Waits for pricing settings before showing the form
export default function JobCalculator({ lead, onUseQuote, quoteLocked }) {
  const { pricing, error } = usePricing()

  if (error) {
    return (
      <div className="activity-panel">
        <h2>Job Calculator</h2>
        <p className="error">{error}</p>
      </div>
    )
  }

  if (!pricing) {
    return (
      <div className="activity-panel">
        <h2>Job Calculator</h2>
        <p className="activity-empty">Loading pricing...</p>
      </div>
    )
  }

  return <JobCalculatorForm lead={lead} pricing={pricing} onUseQuote={onUseQuote} quoteLocked={quoteLocked} />
}

function JobCalculatorForm({ lead, pricing, onUseQuote, quoteLocked }) {
  // Slab, finish and quantity start blank so their placeholders show; blank counts as zero
  const [slabName, setSlabName] = useState('')
  const [finish, setFinish] = useState('')
  const [thickness, setThickness] = useState('20mm')
  const [quantity, setQuantity] = useState('')
  const [exporting, setExporting] = useState(false)

  const slab = pricing.slabs.find((s) => s.name === slabName)
  const availableFinishes = slab ? Object.keys(slab.finishes) : []
  const activeFinish = availableFinishes.includes(finish) ? finish : (availableFinishes[0] ?? '')

  const handleSlabChange = (e) => {
    setSlabName(e.target.value)
    setFinish('')
  }

  const { slabCost, cuttingCost, margin, subtotal, vat, total } = calculateJob(pricing, {
    slabName,
    finish: activeFinish,
    thickness,
    quantity
  })

  const handleExport = async () => {
    setExporting(true)
    try {
      await generateQuotePdf({
        lead,
        slabName,
        finish: activeFinish,
        thickness,
        quantity,
        subtotal,
        vat,
        total
      })
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="activity-panel">
      <h2>Job Calculator</h2>

      <div className="calc-row calc-compact">
        <select aria-label="Slab name" value={slabName} onChange={handleSlabChange}>
          <option value="" disabled>Slab name</option>
          {pricing.slabs.map((s) => (
            <option key={s.name} value={s.name}>{s.name}</option>
          ))}
        </select>
        <select aria-label="Finish" value={activeFinish} onChange={(e) => setFinish(e.target.value)} disabled={availableFinishes.length < 2}>
          <option value="" disabled>Finish</option>
          {availableFinishes.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
      </div>

      <div className="calc-row calc-compact">
        <input
          type="number"
          min="1"
          step="1"
          placeholder="Slab qty"
          aria-label="Slab quantity"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
        />
        <select aria-label="Thickness" value={thickness} onChange={(e) => setThickness(e.target.value)}>
          <option value="20mm">20mm</option>
          <option value="30mm">30mm</option>
        </select>
      </div>

      <div className="calc-summary">
        <div className="calc-summary-row">
          <span>Slab supply</span>
          <span>{currency(slabCost)}</span>
        </div>
        <div className="calc-summary-row">
          <span>Fabrication</span>
          <span>{currency(cuttingCost)}</span>
        </div>
        <div className="calc-summary-row">
          <span>Margin ({Number(((pricing.marginRate ?? 0) * 100).toFixed(2))}%)</span>
          <span>{currency(margin)}</span>
        </div>
        <div className="calc-summary-row">
          <span>Subtotal (ex. VAT)</span>
          <span>{currency(subtotal)}</span>
        </div>
        <div className="calc-summary-row">
          <span>VAT ({Math.round(pricing.vatRate * 100)}%)</span>
          <span>{currency(vat)}</span>
        </div>
        <div className="calc-summary-row calc-summary-total">
          <span>Total inc. VAT</span>
          <span>{currency(total)}</span>
        </div>
      </div>

      <div className="calc-actions">
        {onUseQuote && (
          <button
            type="button"
            className="export-quote-btn"
            disabled={quoteLocked || !slabName || !quantity}
            onClick={() => onUseQuote(Math.round(total * 100) / 100, {
              selectedMaterial: slabName,
              materialFinish: activeFinish,
              materialThickness: thickness === '20mm' ? '20 mm' : '30 mm',
              quantity: String(quantity)
            }, {
              // Margin breakdown, ex-VAT, saved with the quote
              costPrice: Math.round((slabCost + cuttingCost) * 100) / 100,
              marginRate: pricing.marginRate ?? 0,
              marginAmount: Math.round(margin * 100) / 100
            })}
            title={quoteLocked ? 'The quote is locked once the job is booked' : undefined}
          >
            Use as quote value
          </button>
        )}
        <button type="button" className="export-quote-btn" onClick={handleExport} disabled={exporting || !slabName || !quantity}>
          {exporting ? 'Generating...' : 'Export Quote (PDF)'}
        </button>
      </div>
    </div>
  )
}
