/**
 * Public registers a visitor (or a Practice admin) can check a qualification against.
 * Recognising the address only says which register a link points to: it is not a check.
 * A qualification is verified only when a Practice admin has looked and recorded it.
 */
export const REGISTERS = [
  { name: "CIMSPA", hosts: ["cimspa.co.uk"], for: "Personal trainers, gym instructors and coaches", search: "https://www.cimspa.co.uk/directory/" },
  { name: "HCPC", hosts: ["hcpc-uk.org"], for: "Physiotherapists and dietitians", search: "https://www.hcpc-uk.org/check-the-register/" },
  { name: "AfN register", hosts: ["associationfornutrition.org"], for: "Registered nutritionists (RNutr, ANutr)", search: "https://www.associationfornutrition.org/register/search-the-register" },
  { name: "BANT", hosts: ["bant.org.uk"], for: "Nutritional therapists", search: "https://practitioner-search.bant.org.uk/" },
  { name: "CNHC", hosts: ["cnhc.org.uk"], for: "Nutritional therapists and complementary practitioners", search: "https://www.cnhc.org.uk/" },
  { name: "BASES", hosts: ["bases.org.uk"], for: "Sport and exercise scientists", search: "https://www.bases.org.uk/" },
] as const

export type Register = (typeof REGISTERS)[number]

/** The known register a link points to, if any. Matches the host or any of its subdomains. */
export function registerFor(url: string | null | undefined): Register | null {
  if (!url) return null
  let host: string
  try {
    const u = new URL(url)
    if (u.protocol !== "https:") return null
    host = u.hostname.toLowerCase()
  } catch {
    return null
  }
  return REGISTERS.find((r) => r.hosts.some((h) => host === h || host.endsWith(`.${h}`))) ?? null
}

export type QualificationStatus = "unverified" | "pending" | "verified" | "rejected"

/** How a verified qualification was checked, in the words the public page uses. */
export function verifiedLabel(method: "register" | "certificate" | null, registerUrl: string | null) {
  if (method === "certificate") return "Certificate checked by Practice"
  const reg = registerFor(registerUrl)
  return reg ? `Checked by Practice on the ${reg.name} register` : "Checked by Practice on a public register"
}
