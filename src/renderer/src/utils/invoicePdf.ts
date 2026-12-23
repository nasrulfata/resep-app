import type { Invoice } from '../stores/invoice'

interface LogoImageData {
  bytes: Uint8Array
  width: number
  height: number
}

function formatRupiah(val: number): string {
  return 'Rp' + Math.round(val || 0).toLocaleString('id-ID')
}

function getHariIndonesia(dateStr?: string): string {
  if (!dateStr) return '-'
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return '-'
  const dt = new Date(y, m - 1, d)
  return days[dt.getDay()] || '-'
}

function formatTanggalIndo(dateStr?: string): string {
  if (!dateStr) return '-'
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ]
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return dateStr
  return `${d} ${months[m - 1] || ''} ${y}`
}

function escapePdfText(text: string): string {
  return (text || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

async function loadLogoAsJpeg(logoUrl: string): Promise<LogoImageData | null> {
  if (typeof document === 'undefined' || !logoUrl) return null
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      try {
        const targetW = 300
        const ratio = img.naturalHeight && img.naturalWidth ? img.naturalHeight / img.naturalWidth : 0.68
        const targetH = Math.round(targetW * ratio)
        const canvas = document.createElement('canvas')
        canvas.width = targetW
        canvas.height = targetH
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(null)
          return
        }
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, targetW, targetH)
        ctx.drawImage(img, 0, 0, targetW, targetH)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.92)
        const base64 = dataUrl.split(',')[1]
        const binary = atob(base64)
        const bytes = new Uint8Array(binary.length)
        for (let i = 0; i < binary.length; i++) {
          bytes[i] = binary.charCodeAt(i)
        }
        resolve({ bytes, width: targetW, height: targetH })
      } catch {
        resolve(null)
      }
    }
    img.onerror = () => resolve(null)
    img.src = logoUrl
  })
}

function createTextMeasurer() {
  const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null
  const ctx = canvas ? canvas.getContext('2d') : null
  return (text: string, size: number, bold = false): number => {
    if (!ctx) return text.length * size * 0.52
    ctx.font = `${bold ? 'bold ' : ''}${size}px Helvetica, Arial, sans-serif`
    return ctx.measureText(text).width
  }
}

function wrapText(text: string, maxWidth: number, size: number, bold: boolean, measure: (t: string, s: number, b: boolean) => number): string[] {
  const words = (text || '-').split(/\s+/)
  const lines: string[] = []
  let current = ''
  for (const w of words) {
    const test = current ? `${current} ${w}` : w
    if (measure(test, size, bold) <= maxWidth) {
      current = test
    } else {
      if (current) lines.push(current)
      current = w
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : ['-']
}

export async function generateInvoicePdfBytes(inv: Invoice, logoUrl?: string): Promise<Uint8Array> {
  const PAGE_W = 595.28
  const PAGE_H = 841.89
  const MARGIN = 40
  const CONTENT_W = PAGE_W - MARGIN * 2

  const measure = createTextMeasurer()
  const logo = logoUrl ? await loadLogoAsJpeg(logoUrl) : null
  const qrisImg = inv.paymentInfo?.fotoQris ? await loadLogoAsJpeg(inv.paymentInfo.fotoQris) : null

  const pages: string[] = []
  let ops: string[] = []

  const pushPage = () => {
    pages.push(ops.join('\n'))
    ops = []
  }

  const yPdf = (topY: number) => PAGE_H - topY

  const drawRect = (x: number, topY: number, w: number, h: number, fillRgb: string, strokeRgb?: string) => {
    const y = PAGE_H - topY - h
    ops.push('q')
    ops.push(`${fillRgb} rg`)
    if (strokeRgb) {
      ops.push(`${strokeRgb} RG 0.8 w`)
      ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re B`)
    } else {
      ops.push(`${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`)
    }
    ops.push('Q')
  }

  const drawLine = (x1: number, topY1: number, x2: number, topY2: number, rgb: string, width = 1) => {
    ops.push('q')
    ops.push(`${rgb} RG ${width} w`)
    ops.push(`${x1.toFixed(2)} ${yPdf(topY1).toFixed(2)} m ${x2.toFixed(2)} ${yPdf(topY2).toFixed(2)} l S`)
    ops.push('Q')
  }

  const drawText = (
    text: string,
    x: number,
    topY: number,
    size: number,
    rgb: string,
    bold = false,
    align: 'left' | 'right' | 'center' = 'left'
  ) => {
    const safe = escapePdfText(text)
    const font = bold ? '/F2' : '/F1'
    let drawX = x
    if (align === 'right') {
      drawX = x - measure(safe, size, bold)
    } else if (align === 'center') {
      drawX = x - measure(safe, size, bold) / 2
    }
    ops.push(`BT ${font} ${size} Tf ${rgb} rg 1 0 0 1 ${drawX.toFixed(2)} ${yPdf(topY).toFixed(2)} Tm (${safe}) Tj ET`)
  }

  const NAVY = '0.090 0.176 0.302' // #172D4D
  const SLATE = '0.200 0.255 0.333' // #334155
  const MUTED = '0.392 0.455 0.545' // #64748B
  const WHITE = '1 1 1'
  const LIGHT_BG = '0.957 0.965 0.976' // #F4F6F9
  const STRIPE_BG = '0.973 0.980 0.988' // #F8FAFC
  const BORDER = '0.886 0.910 0.941' // #E2E8F0

  // --- HEADER ---
  let cursorY = 42
  if (logo) {
    const drawH = 48
    const drawW = Math.round((drawH * logo.width) / logo.height)
    const imgY = PAGE_H - cursorY - drawH
    ops.push('q')
    ops.push(`${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${MARGIN.toFixed(2)} ${imgY.toFixed(2)} cm /Im1 Do`)
    ops.push('Q')

    drawText("ICAH's Homemade", MARGIN + drawW + 12, cursorY + 18, 15, NAVY, true)
    drawText('Homemade Quality & Freshly Made', MARGIN + drawW + 12, cursorY + 34, 9.5, MUTED, false)
  } else {
    drawRect(MARGIN, cursorY, 44, 44, NAVY)
    drawText('IH', MARGIN + 22, cursorY + 28, 16, WHITE, true, 'center')
    drawText("ICAH's Homemade", MARGIN + 56, cursorY + 18, 15, NAVY, true)
    drawText('Homemade Quality & Freshly Made', MARGIN + 56, cursorY + 34, 9.5, MUTED, false)
  }

  drawText('INVOICE', PAGE_W - MARGIN, cursorY + 20, 22, NAVY, true, 'right')
  drawText(`No. Invoice: ${inv.nomor_invoice}`, PAGE_W - MARGIN, cursorY + 36, 9.5, SLATE, false, 'right')
  drawText(`Tanggal Invoice: ${formatTanggalIndo(inv.tanggal_invoice)}`, PAGE_W - MARGIN, cursorY + 49, 9.5, SLATE, false, 'right')
  drawText(`ID Pesanan: ${inv.kode_pesanan || '-'}`, PAGE_W - MARGIN, cursorY + 62, 9.5, SLATE, false, 'right')

  cursorY += 76
  drawLine(MARGIN, cursorY, PAGE_W - MARGIN, cursorY, NAVY, 2.2)

  // --- CUSTOMER INFO BOX ---
  cursorY += 16
  drawRect(MARGIN, cursorY, CONTENT_W, 52, LIGHT_BG, BORDER)
  drawText(`Nama Pemesan: ${inv.nama_pemesan || '-'}`, MARGIN + 14, cursorY + 21, 10, NAVY, true)
  drawText(`ID Pesanan: ${inv.kode_pesanan || '-'}`, MARGIN + 14, cursorY + 38, 10, SLATE, false)

  drawText(`Hari Pesanan: ${getHariIndonesia(inv.tanggal_pesanan)}`, PAGE_W - MARGIN - 14, cursorY + 21, 10, SLATE, false, 'right')
  drawText(`Tanggal Pesanan: ${formatTanggalIndo(inv.tanggal_pesanan)}`, PAGE_W - MARGIN - 14, cursorY + 38, 10, SLATE, false, 'right')

  // --- DETAIL PESANAN TABLE ---
  cursorY += 72
  drawText('DETAIL PESANAN', MARGIN, cursorY, 10.5, NAVY, true)
  cursorY += 10

  const colNo = MARGIN
  const colNama = MARGIN + 38
  const colHarga = MARGIN + 325
  const colQty = MARGIN + 410
  const colSub = PAGE_W - MARGIN

  const drawTableHeader = (y: number) => {
    drawRect(MARGIN, y, CONTENT_W, 26, NAVY)
    drawText('No.', colNo + 18, y + 17, 9.5, WHITE, true, 'center')
    drawText('Nama Produk', colNama + 6, y + 17, 9.5, WHITE, true, 'left')
    drawText('Harga Satuan', colHarga, y + 17, 9.5, WHITE, true, 'right')
    drawText('Jumlah Item', colQty, y + 17, 9.5, WHITE, true, 'center')
    drawText('Subtotal', colSub - 10, y + 17, 9.5, WHITE, true, 'right')
    return y + 26
  }

  cursorY = drawTableHeader(cursorY)

  const items = inv.items || []
  const totalQty = items.reduce((s, it) => s + Number(it.jumlah || 0), 0)
  const itemsSubtotal = items.reduce((s, it) => s + Number(it.subtotal || 0), 0)
  const biayaTambahan = Number(inv.biaya_tambahan || 0)

  items.forEach((item, idx) => {
    if (cursorY > PAGE_H - 180) {
      pushPage()
      cursorY = 44
      cursorY = drawTableHeader(cursorY)
    }

    const rowH = 26
    if (idx % 2 === 1) {
      drawRect(MARGIN, cursorY, CONTENT_W, rowH, STRIPE_BG)
    }
    drawLine(MARGIN, cursorY + rowH, PAGE_W - MARGIN, cursorY + rowH, BORDER, 0.7)

    drawText(String(idx + 1), colNo + 18, cursorY + 17, 9.5, MUTED, false, 'center')
    drawText(item.nama_produk, colNama + 6, cursorY + 17, 9.5, NAVY, true, 'left')
    drawText(formatRupiah(item.harga), colHarga, cursorY + 17, 9.5, SLATE, false, 'right')
    drawText(String(item.jumlah), colQty, cursorY + 17, 9.5, SLATE, false, 'center')
    drawText(formatRupiah(item.subtotal), colSub - 10, cursorY + 17, 9.5, NAVY, true, 'right')

    cursorY += rowH
  })

  // --- SUMMARY BOX ---
  if (cursorY > PAGE_H - 180) {
    pushPage()
    cursorY = 44
  }

  cursorY += 16
  const sumW = 240
  const sumX = PAGE_W - MARGIN - sumW
  const sumH = biayaTambahan > 0 ? 100 : 82
  drawRect(sumX, cursorY, sumW, sumH, LIGHT_BG, BORDER)

  let sumY = cursorY + 20
  drawText('Total Jumlah Item', sumX + 12, sumY, 9.5, SLATE)
  drawText(`${totalQty} item`, PAGE_W - MARGIN - 12, sumY, 9.5, NAVY, true, 'right')

  sumY += 18
  drawText('Subtotal Produk', sumX + 12, sumY, 9.5, SLATE)
  drawText(formatRupiah(itemsSubtotal), PAGE_W - MARGIN - 12, sumY, 9.5, NAVY, true, 'right')

  if (biayaTambahan > 0) {
    sumY += 18
    drawText(inv.keterangan_tambahan || 'Biaya Kardus', sumX + 12, sumY, 9.5, SLATE)
    drawText(formatRupiah(biayaTambahan), PAGE_W - MARGIN - 12, sumY, 9.5, NAVY, true, 'right')
  }

  sumY += 10
  drawLine(sumX + 12, sumY, PAGE_W - MARGIN - 12, sumY, NAVY, 1.5)
  sumY += 16
  drawText('Total Seluruh Pesanan', sumX + 12, sumY, 10.5, NAVY, true)
  drawText(formatRupiah(inv.total), PAGE_W - MARGIN - 12, sumY, 11, NAVY, true, 'right')

  // --- NOTES ---
  cursorY += sumH + 20
  const noteLines = wrapText(`Catatan: ${inv.catatan || '-'}`, CONTENT_W - 28, 9.5, false, measure)
  const noteH = Math.max(34, 18 + noteLines.length * 14)
  drawRect(MARGIN, cursorY, CONTENT_W, noteH, LIGHT_BG, BORDER)
  drawRect(MARGIN, cursorY, 4, noteH, NAVY)
  noteLines.forEach((line, i) => {
    drawText(line, MARGIN + 14, cursorY + 21 + i * 14, 9.5, SLATE, i === 0)
  })

  // --- PAYMENT INFO (BANK & QRIS) ---
  let afterPaymentY = cursorY + noteH
  const pay = inv.paymentInfo
  const hasBank = !!(pay?.namaBank || pay?.nomorRekening)
  if (hasBank || qrisImg) {
    const payTopY = afterPaymentY + 14
    const payH = qrisImg ? 98 : 66
    if (payTopY + payH > PAGE_H - 70) {
      pushPage()
      afterPaymentY = 30
    }
    const boxY = afterPaymentY + 14
    drawRect(MARGIN, boxY, CONTENT_W, payH, LIGHT_BG, BORDER)
    drawText('INFORMASI PEMBAYARAN', MARGIN + 14, boxY + 20, 9.5, NAVY, true)

    let bankY = boxY + 38
    if (pay?.namaBank) {
      drawText(`Bank: ${pay.namaBank}`, MARGIN + 14, bankY, 9.5, SLATE)
      bankY += 15
    }
    if (pay?.nomorRekening) {
      drawText(`No. Rekening: ${pay.nomorRekening}`, MARGIN + 14, bankY, 10, NAVY, true)
      bankY += 15
    }
    if (pay?.atasNama) {
      drawText(`Atas Nama: ${pay.atasNama}`, MARGIN + 14, bankY, 9.5, SLATE)
    }

    if (qrisImg) {
      const qSize = 72
      const qW = qrisImg.width >= qrisImg.height ? qSize : Math.round((qSize * qrisImg.width) / qrisImg.height)
      const qH = qrisImg.height >= qrisImg.width ? qSize : Math.round((qSize * qrisImg.height) / qrisImg.width)
      const qX = PAGE_W - MARGIN - 16 - qW
      const qTopY = boxY + 8
      drawRect(qX - 3, qTopY - 3, qW + 6, qH + 6, WHITE, BORDER)
      const qPdfY = PAGE_H - qTopY - qH
      ops.push('q')
      ops.push(`${qW.toFixed(2)} 0 0 ${qH.toFixed(2)} ${qX.toFixed(2)} ${qPdfY.toFixed(2)} cm /Im2 Do`)
      ops.push('Q')
      drawText('Scan QRIS', qX + qW / 2, qTopY + qH + 12, 8, MUTED, true, 'center')
    }

    afterPaymentY = boxY + payH
  }

  // --- FOOTER ---
  const footerY = Math.max(afterPaymentY + 34, PAGE_H - 56)
  drawLine(MARGIN, footerY - 16, PAGE_W - MARGIN, footerY - 16, BORDER, 0.8)
  drawText(
    "Terima kasih telah memesan di ICAH's Homemade. Made with Love.",
    PAGE_W / 2,
    footerY,
    9.5,
    MUTED,
    false,
    'center'
  )

  pushPage()

  // --- ASSEMBLE PDF 1.4 BINARY ---
  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  let byteLen = 0
  const offsets: number[] = [0]

  const appendStr = (s: string) => {
    const b = encoder.encode(s)
    chunks.push(b)
    byteLen += b.length
  }

  const appendBytes = (b: Uint8Array) => {
    chunks.push(b)
    byteLen += b.length
  }

  appendStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n')

  // Object 1: Catalog, Object 2: Pages, Object 3: Font F1, Object 4: Font F2
  // Optional Im1 (logo) and Im2 (QRIS), then Page + Content pairs
  let nextObjId = 5
  const logoObjId = logo ? nextObjId++ : 0
  const qrisObjId = qrisImg ? nextObjId++ : 0
  const pageCount = pages.length
  const firstPageObjId = nextObjId

  const pageObjIds: number[] = []
  for (let i = 0; i < pageCount; i++) {
    pageObjIds.push(firstPageObjId + i * 2)
  }

  // 1: Catalog
  offsets[1] = byteLen
  appendStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  // 2: Pages
  offsets[2] = byteLen
  appendStr(`2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`)

  // 3: Helvetica
  offsets[3] = byteLen
  appendStr('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n')

  // 4: Helvetica-Bold
  offsets[4] = byteLen
  appendStr('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n')

  // Logo XObject (if present)
  if (logo) {
    offsets[logoObjId] = byteLen
    appendStr(
      `${logoObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.bytes.length} >>\nstream\n`
    )
    appendBytes(logo.bytes)
    appendStr('\nendstream\nendobj\n')
  }

  // QRIS XObject (if present)
  if (qrisImg) {
    offsets[qrisObjId] = byteLen
    appendStr(
      `${qrisObjId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${qrisImg.width} /Height ${qrisImg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${qrisImg.bytes.length} >>\nstream\n`
    )
    appendBytes(qrisImg.bytes)
    appendStr('\nendstream\nendobj\n')
  }

  const xObjEntries: string[] = []
  if (logo) xObjEntries.push(`/Im1 ${logoObjId} 0 R`)
  if (qrisImg) xObjEntries.push(`/Im2 ${qrisObjId} 0 R`)
  const xObjRes = xObjEntries.length ? ` /XObject << ${xObjEntries.join(' ')} >>` : ''

  // Pages & Contents
  for (let i = 0; i < pageCount; i++) {
    const pObjId = firstPageObjId + i * 2
    const cObjId = pObjId + 1
    const contentBytes = encoder.encode(pages[i])

    offsets[pObjId] = byteLen
    appendStr(
      `${pObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>${xObjRes} >> /Contents ${cObjId} 0 R >>\nendobj\n`
    )

    offsets[cObjId] = byteLen
    appendStr(`${cObjId} 0 obj\n<< /Length ${contentBytes.length} >>\nstream\n`)
    appendBytes(contentBytes)
    appendStr('\nendstream\nendobj\n')
  }

  // XRef
  const xrefOffset = byteLen
  const totalObjs = offsets.length
  appendStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`)
  for (let i = 1; i < totalObjs; i++) {
    appendStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }
  appendStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`)

  const out = new Uint8Array(byteLen)
  let pos = 0
  for (const c of chunks) {
    out.set(c, pos)
    pos += c.length
  }
  return out
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}
