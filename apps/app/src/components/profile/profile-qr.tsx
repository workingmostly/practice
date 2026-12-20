import "server-only"
import { Smartphone } from "lucide-react"
import QRCode from "qrcode"
import { PROFILE_HOST } from "@/lib/profile"

/**
 * A QR code of the profile's address in the bottom-right corner, for someone reading it on a
 * computer to open it on their phone. Only on wide screens with a mouse: on a phone it's no use.
 */
export async function ProfileQr({ handle }: { handle: string }) {
  const url = `https://${PROFILE_HOST}/${handle}`
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#111111", light: "#ffffff" } })
  return (
    <aside className="fixed right-5 bottom-5 z-40 hidden w-[132px] rounded-[14px] border border-[var(--pp-line)] bg-[var(--pp-card)] p-2.5 text-center shadow-[0_1px_2px_rgb(0_0_0/.04),0_8px_24px_-12px_rgb(0_0_0/.16)] min-[900px]:block [@media(pointer:coarse)]:hidden">
      <div className="rounded-md bg-white p-1.5 [&_svg]:block [&_svg]:size-full" role="img" aria-label={`QR code for ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="mt-2 flex items-center justify-center gap-1.5 text-left text-[11px]/[1.35] text-[var(--pp-muted)]">
        <Smartphone className="size-3.5 shrink-0" strokeWidth={1.75} aria-hidden />
        <span>Scan to open on your phone</span>
      </p>
    </aside>
  )
}
