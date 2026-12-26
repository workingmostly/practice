/**
 * Coaches bringing other coaches to Practice. One counts once they've signed up with the link and paid their first bill.
 * It's a set amount rather than a free month, which could be worth £100 for three practices paying £2.
 * Say the same in help/articles/refer-a-coach.md.
 */
export const REFERRALS_NEEDED = 3
export const REWARD_PENCE = 1000

/** The link they share, and the one under their profile. Old addresses keep working if they change theirs. */
export const referralLink = (handle: string) => `https://www.ourpractice.co/?ref=${encodeURIComponent(handle)}`

/** The code from a link someone followed, if it could be a profile address. */
export const referralCode = (value: string | null | undefined) => {
  const code = value?.trim().toLowerCase() ?? ""
  return /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(code) ? code : null
}

/** How far they are towards the next reward. */
export const referralProgress = (paid: number) => ({ done: paid % REFERRALS_NEEDED, left: REFERRALS_NEEDED - (paid % REFERRALS_NEEDED) })
