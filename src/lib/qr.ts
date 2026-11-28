/**
 * Leitura de QR Code: usa o leitor nativo do navegador (BarcodeDetector) quando existe
 * (Android/Chrome) e o jsQR como alternativa (iPhone/Safari e outros).
 */
import jsQR from 'jsqr'

interface NativeDetector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>
}

function nativeDetector(): NativeDetector | null {
  const BD = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => NativeDetector }).BarcodeDetector
  try {
    return BD ? new BD({ formats: ['qr_code'] }) : null
  } catch {
    return null
  }
}

function decodeCanvas(source: CanvasImageSource, width: number, height: number, maxSide: number): string | null {
  const scale = Math.min(1, maxSide / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return jsQR(img.data, img.width, img.height, { inversionAttempts: 'attemptBoth' })?.data ?? null
}

/** Lê o QR Code de uma foto (câmera nativa ou galeria). */
export async function decodeQrFromFile(file: Blob): Promise<string | null> {
  const bitmap = await createImageBitmap(file)
  try {
    const native = nativeDetector()
    if (native) {
      const found = await native.detect(bitmap).catch(() => [])
      if (found[0]?.rawValue) return found[0].rawValue
    }
    for (const side of [1600, 1000, 2400]) {
      const r = decodeCanvas(bitmap, bitmap.width, bitmap.height, side)
      if (r) return r
    }
    return null
  } finally {
    bitmap.close()
  }
}

export class CameraError extends Error {}

/**
 * Abre a câmera traseira no <video> e chama `onResult` ao encontrar um QR Code.
 * Retorna a função que encerra a câmera.
 */
export async function startQrScan(video: HTMLVideoElement, onResult: (text: string) => void): Promise<() => void> {
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    throw new CameraError('A câmera ao vivo só funciona com o app em HTTPS. Use "Ler de uma foto".')
  }
  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } }, audio: false })
  } catch (e) {
    const name = (e as DOMException).name
    throw new CameraError(name === 'NotAllowedError' ? 'Permita o acesso à câmera nas configurações do navegador.' : 'Não foi possível abrir a câmera.')
  }
  video.srcObject = stream
  video.setAttribute('playsinline', 'true')
  await video.play().catch(() => {})

  const native = nativeDetector()
  let stopped = false
  let timer: number | undefined
  const tick = async () => {
    if (stopped) return
    if (video.readyState >= 2 && video.videoWidth) {
      let text: string | null = null
      if (native) text = (await native.detect(video).catch(() => []))[0]?.rawValue ?? null
      else text = decodeCanvas(video, video.videoWidth, video.videoHeight, 800)
      if (text && !stopped) {
        onResult(text)
        return
      }
    }
    timer = window.setTimeout(tick, 150)
  }
  void tick()

  return () => {
    stopped = true
    window.clearTimeout(timer)
    stream.getTracks().forEach((t) => t.stop())
    video.srcObject = null
  }
}
