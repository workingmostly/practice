import { Fraunces, Nunito } from "next/font/google"

// The two fonts a coach can pick besides Geist, the app's own. Next downloads them at build time
// and serves them from our domain, so a visitor's browser never asks Google for them.
export const classic = Fraunces({ variable: "--font-profile-classic", subsets: ["latin"], display: "swap", preload: false })
export const friendly = Nunito({ variable: "--font-profile-friendly", subsets: ["latin"], display: "swap", preload: false })

export const profileFontVars = `${classic.variable} ${friendly.variable}`
