// Quote maths for the job calculator. Takes the pricing settings object as input; all money in £.

// Flat cutting cost for a slab quantity and thickness. Quantities above 4 use the 4-slab cost.
export const getCuttingCost = (pricing, quantity, thickness) => {
  const qty = Number(quantity) || 0
  if (qty <= 0) return 0
  const table = pricing.cuttingCosts[thickness] || pricing.cuttingCosts['20mm']
  return table[Math.min(qty, 4)] ?? 0
}

// Works out the price breakdown for one job: slab supply, fabrication (cutting), installation, markup, VAT.
// Every cost is ex-VAT; VAT is added once, to the subtotal.
export const calculateJob = (pricing, { slabName, finish, thickness, quantity }) => {
  const slab = pricing.slabs.find((s) => s.name === slabName)
  const prices = slab?.finishes[finish]
  const pricePerM2 = prices ? (thickness === '30mm' ? prices.price30mm : prices.price20mm) : 0
  const qty = Number(quantity) || 0

  const slabCost = pricePerM2 * pricing.slabAreaM2 * qty
  const cuttingCost = getCuttingCost(pricing, qty, thickness)
  // Installation applies to a job with slabs. Settings saved before installation existed have no value: treat as 0
  const installation = qty > 0 ? (pricing.installation ?? 0) : 0
  const subtotal = slabCost + cuttingCost + installation + pricing.markup

  return {
    slabCost,
    cuttingCost,
    installation,
    markup: pricing.markup,
    subtotal,
    vat: subtotal * pricing.vatRate,
    total: subtotal * (1 + pricing.vatRate)
  }
}
