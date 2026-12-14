"use client"

import { useRef, useState, useTransition } from "react"
import { ImagePlus, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { WorkspaceMark } from "@/components/shell/workspace-menu"
import { uploadImage } from "@/app/(app)/profile/actions"
import { setPracticeImage } from "@/app/(app)/settings/actions"

/** Crops to a centred square and scales to 512px WebP, so uploads are small and sharp. */
async function toSquare(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const side = Math.min(bitmap.width, bitmap.height)
  const size = Math.min(512, side)
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = size
  canvas.getContext("2d")!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size)
  bitmap.close()
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/webp", 0.9))
}

export function PracticeImage({ name, url, owner }: { name: string; url: string | null; owner: boolean }) {
  const [current, setCurrent] = useState(url)
  const [pending, start] = useTransition()
  const input = useRef<HTMLInputElement>(null)

  const upload = (file: File) => start(async () => {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) return void toast.error("Use a PNG, JPEG or WebP image.")
    if (file.size > 10 * 1024 * 1024) return void toast.error("Images can be up to 10 MB.")
    let blob: Blob
    try { blob = await toSquare(file) } catch { return void toast.error("Couldn't read that image.") }
    const fd = new FormData()
    fd.set("file", new File([blob], "practice.webp", { type: "image/webp" }))
    const res = await uploadImage(fd)
    if (res.error || !res.url) return void toast.error(res.error ?? "Couldn't upload the image.")
    const saved = await setPracticeImage(res.url)
    if (saved.error) return void toast.error(saved.error)
    setCurrent(res.url)
    toast.success("Practice image updated")
  })

  return (
    <div className="flex items-center gap-4">
      <WorkspaceMark ws={{ name, logoUrl: current }} className="size-16 rounded-2xl text-lg" />
      <div className="grid gap-2">
        <div>
          <div className="text-sm font-medium">Practice image</div>
          <p className="text-sm text-muted-foreground">Shown next to your practice name in the sidebar and on your public profile. A square logo or photo works best.</p>
        </div>
        {owner ? (
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => input.current?.click()}>
              {pending ? <Loader2 className="animate-spin" /> : <ImagePlus />} {current ? "Change image" : "Upload image"}
            </Button>
            {current ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={pending}
                onClick={() => start(async () => {
                  const res = await setPracticeImage(null)
                  if (res.error) toast.error(res.error)
                  else { setCurrent(null); toast.success("Image removed") }
                })}
              >
                Remove
              </Button>
            ) : null}
            <input
              ref={input}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              tabIndex={-1}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ""
                if (file) upload(file)
              }}
            />
          </div>
        ) : null}
      </div>
    </div>
  )
}
