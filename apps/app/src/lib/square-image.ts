/** What a photo or logo can be chosen from. */
export const IMAGE_TYPES = "image/png,image/jpeg,image/webp"

/** Crops an image to a centred square of up to 512px, so uploads are small and sharp. Or says what's wrong with it. */
export async function squareImage(file: File): Promise<File | string> {
  if (!IMAGE_TYPES.split(",").includes(file.type)) return "Use a PNG, JPEG or WebP image."
  if (file.size > 10 * 1024 * 1024) return "Images can be up to 10 MB."
  try {
    const bitmap = await createImageBitmap(file)
    const side = Math.min(bitmap.width, bitmap.height)
    const size = Math.min(512, side)
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = size
    canvas.getContext("2d")!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size)
    bitmap.close()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9))
    // Safari can't make WebP and gives a PNG instead, so go by what came back.
    if (blob) return new File([blob], "image", { type: blob.type })
  } catch {}
  return "Couldn't read that image."
}
