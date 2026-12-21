import { ipcMain, BrowserWindow, dialog } from 'electron'
import fs from 'node:fs/promises'
import InvoiceRepository from '../database/repositories/InvoiceRepository'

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
  const rowsHtml = (inv.items || [])
    .map(
      (item, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>${escapeHtml(item.nama_produk)}</td>
        <td style="text-align:right;">${formatRupiah(item.harga)}</td>
        <td style="text-align:center;">${item.jumlah}</td>
        <td style="text-align:right;font-weight:600;">${formatRupiah(item.subtotal)}</td>
      </tr>
    `
    )
    .join('')

  const itemsSubtotal = (inv.items || []).reduce((sum, it) => sum + Number(it.subtotal || 0), 0)
  const biayaTambahan = Number(inv.biaya_tambahan || 0)
  const extraRowHtml =
    biayaTambahan > 0
      ? `<div class="summary-row">
          <span>${escapeHtml(inv.keterangan_tambahan || 'Biaya Kardus / Tambahan')}</span>
          <strong>${formatRupiah(biayaTambahan)}</strong>
        </div>`
      : ''

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Invoice ${escapeHtml(inv.nomor_invoice)}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1e293b; margin: 36px; font-size: 13px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #4338ca; padding-bottom: 16px; margin-bottom: 24px; }
    .title { font-size: 28px; font-weight: 800; color: #4338ca; letter-spacing: 2px; margin: 0; }
    .inv-meta { text-align: right; line-height: 1.6; }
    .info-grid { display: flex; justify-content: space-between; margin-bottom: 24px; background: #f8fafc; padding: 14px 18px; border-radius: 8px; border: 1px solid #e2e8f0; }
    .info-col p { margin: 4px 0; }
    .section-title { font-size: 14px; font-weight: 700; color: #334155; margin-bottom: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
    th { background: #4338ca; color: #ffffff; padding: 10px 12px; font-size: 12px; text-align: left; }
    td { padding: 10px 12px; border-bottom: 1px solid #e2e8f0; }
    tr:nth-child(even) td { background: #f8fafc; }
    .summary { display: flex; justify-content: flex-end; margin-top: 12px; }
    .summary-box { width: 280px; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; background: #f8fafc; }
    .summary-row { display: flex; justify-content: space-between; margin-bottom: 8px; }
    .summary-total { display: flex; justify-content: space-between; border-top: 2px solid #4338ca; padding-top: 10px; margin-top: 8px; font-size: 16px; font-weight: 800; color: #4338ca; }
    .notes { margin-top: 20px; font-size: 12px; color: #475569; background: #fffbeb; padding: 10px 14px; border-radius: 6px; border: 1px solid #fde68a; }
    .footer { margin-top: 40px; text-align: center; color: #94a3b8; font-size: 11px; border-top: 1px solid #e2e8f0; padding-top: 12px; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="title">INVOICE</h1>
      <p style="margin:4px 0 0;color:#64748b;">Tagihan Resmi Pesanan</p>
    </div>
    <div class="inv-meta">
      <div><strong>Nomor Invoice:</strong> ${escapeHtml(inv.nomor_invoice)}</div>
      <div><strong>Tanggal Invoice:</strong> ${formatTanggalIndo(inv.tanggal_invoice)}</div>
    </div>
  </div>

  <div class="info-grid">
    <div class="info-col">
      <p><strong>ID Pesanan:</strong> ${escapeHtml(inv.kode_pesanan || '-')}</p>
      <p><strong>Nama Pemesan:</strong> ${escapeHtml(inv.nama_pemesan || '-')}</p>
    </div>
    <div class="info-col" style="text-align:right;">
      <p><strong>Hari Pesanan:</strong> ${getHariIndonesia(inv.tanggal_pesanan)}</p>
      <p><strong>Tanggal Pesanan:</strong> ${formatTanggalIndo(inv.tanggal_pesanan)}</p>
    </div>
  </div>

  <div class="section-title">Rincian Pesanan</div>
  <table>
    <thead>
      <tr>
        <th style="width:40px;text-align:center;">No.</th>
        <th>Nama Produk</th>
        <th style="text-align:right;">Harga Satuan</th>
        <th style="width:80px;text-align:center;">Jumlah</th>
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
        <span>Total Seluruh Produk</span>
        <strong>${formatRupiah(itemsSubtotal)}</strong>
      </div>
      ${extraRowHtml}
      <div class="summary-total">
        <span>Grand Total</span>
        <span>${formatRupiah(inv.total)}</span>
      </div>
    </div>
  </div>

  ${inv.catatan ? `<div class="notes"><strong>Catatan:</strong> ${escapeHtml(inv.catatan)}</div>` : ''}

  <div class="footer">
    Terima kasih atas pesanan Anda. Dokumen ini dibuat secara otomatis oleh sistem.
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
