import { usePricing } from '../hooks/usePricing'

// onChange updates the form as the user types; onSave stores the value (on pick, or when the text box loses focus)
export default function SelectedMaterialField({ value, onChange, onSave }) {
  const { pricing } = usePricing()
  const materialNames = pricing ? pricing.slabs.map((s) => s.name) : []
  const isKnown = materialNames.includes(value)
  const isOther = value === '' || !isKnown

  const handleSelectChange = (e) => {
    const next = e.target.value === 'Other' ? '' : e.target.value
    onChange({ target: { name: 'selectedMaterial', value: next } })
    if (next) onSave(next)
  }

  const handleTextChange = (e) => {
    onChange({ target: { name: 'selectedMaterial', value: e.target.value } })
  }

  return (
    <>
      <select value={isOther ? 'Other' : value} onChange={handleSelectChange}>
        <option value="Other">Other</option>
        {materialNames.map((name) => (
          <option key={name} value={name}>{name}</option>
        ))}
      </select>
      {isOther && (
        <input
          type="text"
          className="material-other-input"
          value={value}
          onChange={handleTextChange}
          onBlur={(e) => onSave(e.target.value.trim())}
          placeholder="Enter material name"
        />
      )}
    </>
  )
}
