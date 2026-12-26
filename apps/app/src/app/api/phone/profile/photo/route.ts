import { saveProfilePart, uploadImage } from "@/app/(app)/profile/actions"
import { bodyOf, check, forPhone, ownersOnly, unknownChange } from "@/lib/phone"

/** A new photo or logo, sent as base64. The phone makes it smaller first. */
export const POST = forPhone(async (req) => {
  await ownersOnly()
  const { image } = await bodyOf(req)
  if (typeof image !== "string" || !image) throw unknownChange()
  const form = new FormData()
  form.set("file", new File([Buffer.from(image, "base64")], "photo.jpg", { type: "image/jpeg" }))
  const { url } = check(await uploadImage(form))
  check(await saveProfilePart({ logo_url: url! }))
  return { url }
})
