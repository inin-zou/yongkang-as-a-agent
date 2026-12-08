import type { Experience } from '../../types'

// Dates are stored as YYYY-MM; only the year is shown.
function formatDate(d: string) {
  return d.split('-')[0]
}

export default function ExperienceBlock({ experience }: { experience: Experience }) {
  const start = formatDate(experience.startDate)
  const end = experience.endDate ? formatDate(experience.endDate) : 'Present'
  const range = start === end ? start : `${start} — ${end}`

  return (
    <div className="experience-block">
      <div className="experience-date">{range}</div>
      <h3>{experience.role} — {experience.company}</h3>
      <div className="experience-location">{experience.location}</div>

      <p className="experience-narrative">{experience.skillAssembled}</p>

      <ul className="experience-highlights">
        {experience.highlights.slice(0, 3).map((h, i) => (
          <li key={i}>{h}</li>
        ))}
      </ul>

      {experience.note && (
        <div className="experience-note">Note: {experience.note}</div>
      )}
    </div>
  )
}
