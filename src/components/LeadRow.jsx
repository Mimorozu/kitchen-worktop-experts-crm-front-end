// Shared row for the leads and jobs tables, so both pages share one layout and styling
import { avatarPhoto, addressOf, initials, isDue } from '../utils/leads'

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
          <span className="lead-avatar lead-avatar-fallback" aria-hidden="true">{initials(lead.name)}</span>
        )}
      </td>
      <td className="lead-name-col">
        <span className="lead-name-text">
          {lead.name}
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
        {lead.postcode}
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
          <span className={`status-badge status-${lead.status.toLowerCase().replace(/\s+/g, '-')}`}>
            {lead.status}
          </span>
        </td>
      )}
      {children}
    </tr>
  )
}
