import { ipcMain, BrowserWindow, dialog } from 'electron'
import fs from 'node:fs/promises'
import fsSync from 'node:fs'
import icahLogoPath from '../../../resources/icah-logo.png?asset'
import InvoiceRepository from '../database/repositories/InvoiceRepository'

let cachedLogoDataUrl = ''
function getLogoDataUrl(): string {
  if (cachedLogoDataUrl) return cachedLogoDataUrl
  try {
    const buf = fsSync.readFileSync(icahLogoPath)
    cachedLogoDataUrl = `data:image/png;base64,${buf.toString('base64')}`
  } catch {
    cachedLogoDataUrl = ''
  }
  return cachedLogoDataUrl
}

function formatRupiah(value: number): string {
  return 'Rp' + Math.round(value || 0).toLocaleString('id-ID')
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

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function buildInvoiceHtml(inv: NonNullable<ReturnType<typeof InvoiceRepository.findById>>): string {
  const items = inv.items || []
  const totalQty = items.reduce((sum, it) => sum + Number(it.jumlah || 0), 0)
  const itemsSubtotal = items.reduce((sum, it) => sum + Number(it.subtotal || 0), 0)
  const biayaTambahan = Number(inv.biaya_tambahan || 0)

  const rowsHtml = items
    .map(
      (item, idx) => `
      <tr>
        <td style="text-align:center;color:#475569;">${idx + 1}</td>
        <td style="font-weight:600;color:#172D4D;">${escapeHtml(item.nama_produk)}</td>
        <td style="text-align:right;color:#334155;">${formatRupiah(item.harga)}</td>
        <td style="text-align:center;color:#334155;">${item.jumlah}</td>
        <td style="text-align:right;font-weight:700;color:#172D4D;">${formatRupiah(item.subtotal)}</td>
      </tr>
    `
    )
    .join('')

  const extraRowHtml =
    biayaTambahan > 0
      ? `<div class="summary-row">
          <span>${escapeHtml(inv.keterangan_tambahan || 'Biaya Kardus / Tambahan')}</span>
          <strong>${formatRupiah(biayaTambahan)}</strong>
        </div>`
      : ''

  const pay = inv.paymentInfo
  const hasBank = !!(pay?.nomorRekening || pay?.namaBank)
  const hasQris = !!pay?.fotoQris
  const paymentHtml =
    hasBank || hasQris
      ? `<div class="payment-box">
          <div class="payment-left">
            <div class="payment-title">INFORMASI PEMBAYARAN</div>
            ${
              hasBank
                ? `<div class="payment-bank">
                    ${pay?.namaBank ? `<div><strong>Bank:</strong> ${escapeHtml(pay.namaBank)}</div>` : ''}
                    ${pay?.nomorRekening ? `<div><strong>No. Rekening:</strong> <span class="rek-num">${escapeHtml(pay.nomorRekening)}</span></div>` : ''}
                    ${pay?.atasNama ? `<div><strong>Atas Nama:</strong> ${escapeHtml(pay.atasNama)}</div>` : ''}
                  </div>`
                : ''
            }
          </div>
          ${
            hasQris
              ? `<div class="payment-qris">
                  <img src="${pay!.fotoQris}" alt="QRIS Pembayaran" class="qris-img" />
                  <div class="qris-caption">Scan QRIS</div>
                </div>`
              : ''
          }
        </div>`
      : ''

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Invoice ${escapeHtml(inv.nomor_invoice)} - ICAH's Homemade</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Arial, sans-serif;
      color: #1e293b;
      background: #ffffff;
      margin: 0;
      padding: 20px 24px;
      font-size: 13px;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 3px solid #172D4D;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand-wrap {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .brand-logo {
      height: 56px;
      width: auto;
      max-width: 110px;
      border-radius: 10px;
      object-fit: contain;
      border: 1px solid #e2e8f0;
      background: #ffffff;
      padding: 2px;
    }
    .brand-fallback {
      display: none;
      width: 56px;
      height: 56px;
      border-radius: 12px;
      background: #172D4D;
      color: #ffffff;
      font-weight: 800;
      font-size: 20px;
      align-items: center;
      justify-content: center;
      letter-spacing: 1px;
    }
    .brand-name {
      font-size: 20px;
      font-weight: 800;
      color: #172D4D;
      margin: 0;
    }
    .brand-tagline {
      font-size: 12px;
      color: #64748b;
      margin: 2px 0 0;
    }
    .inv-right {
      text-align: right;
    }
    .title {
      font-size: 28px;
      font-weight: 800;
      color: #172D4D;
      letter-spacing: 3px;
      margin: 0 0 6px;
    }
    .inv-meta {
      font-size: 12.5px;
      color: #334155;
      line-height: 1.65;
    }
    .info-grid {
      display: flex;
      justify-content: space-between;
      margin-bottom: 22px;
      background: #f4f6f9;
      padding: 14px 18px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
    }
    .info-col p { margin: 4px 0; color: #1e293b; }
    .section-title {
      font-size: 13px;
      font-weight: 700;
      color: #172D4D;
      margin: 0 0 10px;
      text-transform: uppercase;
      letter-spacing: 0.8px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 18px;
    }
    th {
      background: #172D4D;
      color: #ffffff;
      padding: 10px 12px;
      font-size: 12px;
      font-weight: 600;
      text-align: left;
    }
    td {
      padding: 10px 12px;
      border-bottom: 1px solid #e2e8f0;
    }
    tr:nth-child(even) td { background: #f8fafc; }
    .summary {
      display: flex;
      justify-content: flex-end;
      margin-top: 8px;
    }
    .summary-box {
      width: 310px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 14px 16px;
      background: #f4f6f9;
    }
    .summary-row {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
      color: #334155;
      font-size: 13px;
    }
    .summary-total {
      display: flex;
      justify-content: space-between;
      border-top: 2px solid #172D4D;
      padding-top: 10px;
      margin-top: 8px;
      font-size: 15px;
      font-weight: 800;
      color: #172D4D;
    }
    .notes {
      margin-top: 20px;
      font-size: 12.5px;
      color: #334155;
      background: #f4f6f9;
      padding: 12px 14px;
      border-radius: 6px;
      border-left: 4px solid #172D4D;
    }
    .payment-box {
      margin-top: 18px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      background: #f4f6f9;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 14px 18px;
    }
    .payment-title {
      font-size: 12px;
      font-weight: 800;
      color: #172D4D;
      letter-spacing: 0.6px;
      margin-bottom: 6px;
    }
    .payment-bank { font-size: 12.5px; color: #334155; line-height: 1.65; }
    .rek-num { font-weight: 800; color: #172D4D; font-size: 13.5px; }
    .payment-qris { text-align: center; flex-shrink: 0; }
    .qris-img {
      width: 110px;
      height: 110px;
      object-fit: contain;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 4px;
    }
    .qris-caption { font-size: 10.5px; color: #64748b; margin-top: 3px; font-weight: 600; }
    .footer {
      margin-top: 36px;
      text-align: center;
      color: #64748b;
      font-size: 12px;
      border-top: 1px solid #e2e8f0;
      padding-top: 14px;
      font-style: italic;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand-wrap">
      ${
        getLogoDataUrl()
          ? `<img src="${getLogoDataUrl()}" alt="ICAH's Homemade" class="brand-logo" />`
          : `<div class="brand-fallback" style="display:flex;">IH</div>`
      }
      <div>
        <h2 class="brand-name">ICAH's Homemade</h2>
        <p class="brand-tagline">Homemade Quality &amp; Freshly Made</p>
      </div>
    </div>
    <div class="inv-right">
      <h1 class="title">INVOICE</h1>
      <div class="inv-meta">
        <div><strong>No. Invoice:</strong> ${escapeHtml(inv.nomor_invoice)}</div>
        <div><strong>Tanggal Invoice:</strong> ${formatTanggalIndo(inv.tanggal_invoice)}</div>
        <div><strong>ID Pesanan:</strong> ${escapeHtml(inv.kode_pesanan || '-')}</div>
      </div>
    </div>
  </div>

  <div class="info-grid">
    <div class="info-col">
      <p><strong>Nama Pemesan:</strong> ${escapeHtml(inv.nama_pemesan || '-')}</p>
      <p><strong>ID Pesanan:</strong> ${escapeHtml(inv.kode_pesanan || '-')}</p>
    </div>
    <div class="info-col" style="text-align:right;">
      <p><strong>Hari Pesanan:</strong> ${getHariIndonesia(inv.tanggal_pesanan)}</p>
      <p><strong>Tanggal Pesanan:</strong> ${formatTanggalIndo(inv.tanggal_pesanan)}</p>
    </div>
  </div>

  <div class="section-title">Detail Pesanan</div>
  <table>
    <thead>
      <tr>
        <th style="width:45px;text-align:center;">No.</th>
        <th>Nama Produk</th>
        <th style="text-align:right;">Harga Satuan</th>
        <th style="width:95px;text-align:center;">Jumlah Item</th>
        <th style="text-align:right;">Subtotal</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="summary">
    <div class="summary-box">
      <div class="summary-row">
        <span>Total Jumlah Item</span>
        <strong>${totalQty} item</strong>
      </div>
      <div class="summary-row">
        <span>Subtotal Produk</span>
        <strong>${formatRupiah(itemsSubtotal)}</strong>
      </div>
      ${extraRowHtml}
      <div class="summary-total">
        <span>Total Seluruh Pesanan</span>
        <span>${formatRupiah(inv.total)}</span>
      </div>
    </div>
  </div>

  <div class="notes">
    <strong>Catatan:</strong> ${inv.catatan ? escapeHtml(inv.catatan) : '-'}
  </div>

  ${paymentHtml}

  <div class="footer">
    Terima kasih telah memesan di ICAH's Homemade. Made with Love.
  </div>
</body>
</html>`
}

export function registerInvoiceIPC() {
  ipcMain.handle('invoice:getAll', () => {
    try {
      const data = InvoiceRepository.getAll()
      return { success: true, data }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })

  ipcMain.handle('invoice:generate', (_, orderId: number, tanggalInvoice?: string) => {
    try {
      const result = InvoiceRepository.generateFromOrder(orderId, tanggalInvoice)
      return { success: true, data: result }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })

  ipcMain.handle('invoice:print', async (_, invoiceId: number) => {
    let printWin: BrowserWindow | null = null
    try {
      const inv = InvoiceRepository.findById(invoiceId)
      if (!inv) {
        return { success: false, message: 'Invoice tidak ditemukan' }
      }

      printWin = new BrowserWindow({
        show: false,
        width: 800,
        height: 1100
      })

      const html = buildInvoiceHtml(inv)
      await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
      await new Promise((r) => setTimeout(r, 250))

      const printed = await new Promise<boolean>((resolve) => {
        printWin!.webContents.print({ silent: false, printBackground: true }, (success) => {
          resolve(success)
        })
      })

      return { success: printed, message: printed ? 'Berhasil mencetak' : 'Pencetakan dibatalkan' }
    } catch (e: any) {
      return { success: false, message: e.message }
    } finally {
      if (printWin && !printWin.isDestroyed()) {
        printWin.close()
      }
    }
  })

  ipcMain.handle('invoice:downloadPdf', async (_, invoiceId: number) => {
    let printWin: BrowserWindow | null = null
    try {
      const inv = InvoiceRepository.findById(invoiceId)
      if (!inv) {
        return { success: false, message: 'Invoice tidak ditemukan' }
      }

      const { canceled, filePath } = await dialog.showSaveDialog({
        title: 'Simpan Invoice PDF',
        defaultPath: `${inv.nomor_invoice}.pdf`,
        filters: [{ name: 'PDF Document', extensions: ['pdf'] }]
      })

      if (canceled || !filePath) {
        return { success: false, canceled: true, message: 'Penyimpanan dibatalkan' }
      }

      printWin = new BrowserWindow({
        show: false,
        width: 800,
        height: 1100
      })

      const html = buildInvoiceHtml(inv)
      await printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`)
      await new Promise((r) => setTimeout(r, 250))

      const pdfBuffer = await printWin.webContents.printToPDF({
        printBackground: true,
        pageSize: 'A4'
      })

      await fs.writeFile(filePath, pdfBuffer)
      return { success: true, filePath }
    } catch (e: any) {
      return { success: false, message: e.message }
    } finally {
      if (printWin && !printWin.isDestroyed()) {
        printWin.close()
      }
    }
  })
}
