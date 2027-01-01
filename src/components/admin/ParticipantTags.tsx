import { INTERVIEW_SHORTLIST_LABEL, INTERVIEW_SHORTLIST_TAG, TRAINEE_TAG, TRAINEE_TAG_LABEL } from "@/lib/participantTags";

export function ParticipantTags({ tags }: { tags: Iterable<string> | undefined }) {
  const set = tags instanceof Set ? tags : new Set(tags ?? []);
  if (!set.has(TRAINEE_TAG) && !set.has(INTERVIEW_SHORTLIST_TAG)) return null;
  return (
    <span className="participant-tags">
      {set.has(TRAINEE_TAG) ? <span className="admin-pill is-trainee">{TRAINEE_TAG_LABEL}</span> : null}
      {set.has(INTERVIEW_SHORTLIST_TAG) ? <span className="admin-pill is-shortlist">{INTERVIEW_SHORTLIST_LABEL}</span> : null}
    </span>
  );
}
