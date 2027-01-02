// Shared row for the leads and jobs tables, so both pages share one layout and styling
import { avatarPhoto, addressOf, isDue, ageLabel, countdownLabel, dayOf } from '../utils/leads'
import { generatedAvatar } from '../utils/avatar'

// One lead as a table row. `children` are extra cells added after Status by the page.
// `details`, when given, replaces the address, phone and email under the name.
// `hideStatus` leaves out the status cell, for tables that don't show status.
// `jobLine`, when given, replaces the material and size line under the postcode.
export default function LeadRow({ lead, onOpen, children, details, hideStatus = false, jobLine }) {
  const photo = avatarPhoto(lead)
  return (
    <tr onClick={() => onOpen(lead.id)} className="lead-row">
      <td className="lead-avatar-col">
        {photo ? (
          <img className="lead-avatar" src={photo.url} alt="" />
        ) : (
          // No uploaded photo: a generated avatar, seeded by the lead so it stays the same
          <img className="lead-avatar" src={generatedAvatar(lead.id)} alt="" />
        )}
      </td>
      <td className="lead-name-col">
        <span className="lead-name-text">
          {lead.name}
          {/* Postcode sits beside the name on phones; the Job column shows it on desktop */}
          <span className="lead-name-postcode">{lead.postcode}</span>
          {isDue(lead) && <span className="due-dot" title="Follow-up due" />}
        </span>
        {/* Address shows on phones only; on the desktop table it stays out of the name cell */}
        {details ?? (
          <>
            {addressOf(lead) && <span className="lead-sub lead-address">{addressOf(lead)}</span>}
            {lead.phone && <span className="lead-sub lead-phone">{lead.phone}</span>}
            {lead.email && <span className="lead-sub lead-email-line">{lead.email}</span>}
          </>
        )}
      </td>
      <td className="lead-job-col">
        <span className="lead-job-postcode">{lead.postcode}</span>
        {jobLine !== undefined ? (
          jobLine && <span className="lead-sub">{jobLine}</span>
        ) : (
          (lead.material || lead.size) && (
            <span className="lead-sub">{[lead.material, lead.size].filter(Boolean).join(' · ')}</span>
          )
        )}
      </td>
      {!hideStatus && (
        <td>
          {/* A new lead shows its age in days in the blue pill, instead of the word New */}
          <span className={`status-badge status-${lead.status.toLowerCase().replace(/\s+/g, '-')}`}>
            {lead.status === 'New' ? ageLabel(lead.createdAt) : lead.status === 'Warehouse Visit Booked' ? `Warehouse Visit Booked · ${countdownLabel(dayOf(lead.warehouseVisitDate))}` : lead.status}
          </span>
        </td>
      )}
      {children}
    </tr>
  )
}
