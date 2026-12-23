/**
 * The practice's own events, as a Supabase `or` filter: ones made here, and any from Google that have become
 * a session, a check-in, a consult or a client's. The rest of the coach's Google Calendar only shows on the
 * calendar page.
 */
export const PRACTICE_EVENTS = "source.eq.practice,client_id.not.is.null,kind.in.(session,check_in,consult)"
