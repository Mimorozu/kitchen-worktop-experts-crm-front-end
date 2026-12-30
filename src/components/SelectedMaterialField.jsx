import { useState } from 'react'
import { usePricing } from '../hooks/usePricing'

// onChange updates the form as the user types; onSave stores the value (on pick, or when the text box loses focus).
// Starts on a "Select material" placeholder. Nothing is picked for the user.
export default function SelectedMaterialField({ value, onChange, onSave }) {
  const { pricing } = usePricing()
  const materialNames = pricing ? pricing.slabs.map((s) => s.name) : []
  // "Other" mode is kept separately, because a blank value is also the placeholder
  const [otherMode, setOtherMode] = useState(() => value !== '' && !materialNames.includes(value))
  const isKnown = materialNames.includes(value)

  // A known slab always wins, so a value set from outside (e.g. the job calculator) shows straight away
  const selectValue = isKnown ? value : (otherMode ? 'Other' : '')

  const handleSelectChange = (e) => {
    const choice = e.target.value
    if (choice === 'Other') {
      setOtherMode(true)
      onChange({ target: { name: 'selectedMaterial', value: '' } })
      return
    }
    setOtherMode(false)
    onChange({ target: { name: 'selectedMaterial', value: choice } })
    // Picking the placeholder clears the saved material too
    onSave(choice)
  }

  const handleTextChange = (e) => {
    onChange({ target: { name: 'selectedMaterial', value: e.target.value } })
  }

  return (
    <>
      <select value={selectValue} onChange={handleSelectChange}>
        <option value="">Select material</option>
        <option value="Other">Other</option>
        {materialNames.map((name) => (
          <option key={name} value={name}>{name}</option>
        ))}
      </select>
      {otherMode && !isKnown && (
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
