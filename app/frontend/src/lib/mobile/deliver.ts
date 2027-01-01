// Saving, sharing and printing an exported file: Capacitor on the phone, a plain
// download in a browser.
import { Capacitor, registerPlugin } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

interface AstroPrint {
  print(options: { html: string; name: string }): Promise<{ path?: string } | void>
}

const AstroPrint = registerPlugin<AstroPrint>('AstroPrint')

export const isNative = () => Capacitor.isNativePlatform()

/**
 * ExportContent gives the file as base64. Plain text, which an earlier or other
 * bridge may send, is told apart by not being strict base64 that decodes as UTF-8.
 */
export function bytesOf(data: string): Uint8Array<ArrayBuffer> | null {
  if (!data || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return null
  try {
    const binary = atob(data)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    new TextDecoder('utf-8', { fatal: true }).decode(bytes) // a plain sentence is rarely valid UTF-8 by chance
    return bytes
  } catch {
    return null
  }
}

/** Writes a text file to Documents on the phone, or downloads it in the browser. */
export async function saveFile(name: string, mime: string, data: string): Promise<string> {
  const bytes = bytesOf(data)
  if (isNative()) {
    if (bytes) await Filesystem.writeFile({ directory: Directory.Documents, path: name, data })
    else await Filesystem.writeFile({ directory: Directory.Documents, path: name, data, encoding: Encoding.UTF8 })
    return `Documents/${name}`
  }
  const blob = bytes ? new Blob([bytes], { type: mime }) : new Blob([data], { type: mime })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.style.display = 'none'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000) // the download has started by then
  return name
}

/** Shares the saved file, which on Android is how it opens in another program. */
export async function openFile(path: string): Promise<void> {
  if (!isNative()) return
  const name = path.replace(/^Documents\//, '')
  const { uri } = await Filesystem.getUri({ directory: Directory.Documents, path: name })
  await Share.share({ title: name, files: [uri], dialogTitle: name })
}

/** A phone has no folder window; the export dialog hides its button there. */
export async function showInFolder(): Promise<void> {
  throw new Error('แสดงโฟลเดอร์ได้เฉพาะบนคอมพิวเตอร์')
}

/**
 * Prints the report HTML. On Android the AstroPrint plugin opens the system print
 * dialog, where "Save as PDF" keeps the file in Downloads; a browser prints its
 * own hidden frame. Returns the path the screen shows.
 */
export async function printPdf(html: string, name: string): Promise<string> {
  if (isNative()) {
    const out = await AstroPrint.print({ html, name })
    const path = out && typeof out === 'object' && out.path ? out.path : `${name}.pdf`
    return path
  }
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden'
  document.body.append(frame)
  try {
    await new Promise<void>((resolve) => {
      frame.onload = () => resolve()
      frame.srcdoc = html
    })
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
  } finally {
    frame.remove()
  }
  return `${name}.pdf`
}
