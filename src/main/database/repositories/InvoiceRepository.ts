import { BaseRepository } from './BaseRepository'
import type { OrderItem } from './OrderRepository'

export interface Invoice {
  id?: number
  nomor_invoice: string
  order_id: number
  tanggal_invoice: string
  total: number
  kode_pesanan?: string
  nama_pemesan?: string
  tanggal_pesanan?: string
  catatan?: string
  biaya_tambahan?: number
  keterangan_tambahan?: string
  items?: OrderItem[]
  created_at?: string
  updated_at?: string
}

class InvoiceRepository extends BaseRepository {
  getAll(): Invoice[] {
    const rows = this.db
      .prepare(`
        SELECT
          i.*,
          o.kode_pesanan,
          o.nama_pemesan,
          o.tanggal_pesanan,
          o.catatan,
          o.biaya_tambahan,
          o.keterangan_tambahan
        FROM invoices i
        INNER JOIN orders o ON o.id = i.order_id
        ORDER BY i.id DESC
      `)
      .all() as any[]

    const itemsStmt = this.db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')

    return rows.map((r) => {
      const items = itemsStmt.all(r.order_id) as any[]
      return this.mapRow(r, items)
    })
  }

  findById(id: number): Invoice | undefined {
    const row = this.db
      .prepare(`
        SELECT
          i.*,
          o.kode_pesanan,
          o.nama_pemesan,
          o.tanggal_pesanan,
          o.catatan,
          o.biaya_tambahan,
          o.keterangan_tambahan
        FROM invoices i
        INNER JOIN orders o ON o.id = i.order_id
        WHERE i.id = ?
      `)
      .get(id) as any

    if (!row) return undefined
    const items = this.db
      .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
      .all(row.order_id) as any[]

    return this.mapRow(row, items)
  }

  private generateNomorInvoice(): string {
    const row = this.db
      .prepare('SELECT MAX(id) as maxId FROM invoices')
      .get() as { maxId: number | null }
    let nextNum = (row?.maxId || 0) + 1
    let nomor = `INV-${String(nextNum).padStart(4, '0')}`
    while (this.db.prepare('SELECT id FROM invoices WHERE nomor_invoice = ?').get(nomor)) {
      nextNum++
      nomor = `INV-${String(nextNum).padStart(4, '0')}`
    }
    return nomor
  }

  generateFromOrder(orderId: number, tanggalInvoice?: string): Invoice {
    const order = this.db
      .prepare('SELECT * FROM orders WHERE id = ?')
      .get(orderId) as any

    if (!order) {
      throw new Error('Pesanan tidak ditemukan')
    }

    const existingInv = this.db
      .prepare('SELECT id FROM invoices WHERE order_id = ?')
      .get(orderId) as any

    if (existingInv) {
      throw new Error('Pesanan ini sudah memiliki invoice')
    }

    const items = this.db
      .prepare('SELECT * FROM order_items WHERE order_id = ?')
      .all(orderId) as any[]

    if (items.length === 0) {
      throw new Error('Pesanan tidak memiliki detail produk')
    }

    // Revalidate total from order_items + biaya_tambahan in backend
    const itemsSubtotal = items.reduce((sum, it) => sum + Number(it.harga) * Number(it.jumlah), 0)
    const validatedTotal = itemsSubtotal + (Number(order.biaya_tambahan) || 0)
    const tglInvoice = tanggalInvoice || new Date().toISOString().split('T')[0]
    const nomorInvoice = this.generateNomorInvoice()

    const info = this.db
      .prepare(`
        INSERT INTO invoices (nomor_invoice, order_id, tanggal_invoice, total)
        VALUES (?, ?, ?, ?)
      `)
      .run(nomorInvoice, orderId, tglInvoice, validatedTotal)

    return this.findById(info.lastInsertRowid as number)!
  }

  private mapRow(r: any, items: any[]): Invoice {
    return {
      id: r.id,
      nomor_invoice: r.nomor_invoice,
      order_id: r.order_id,
      tanggal_invoice: r.tanggal_invoice,
      total: Number(r.total) || 0,
      kode_pesanan: r.kode_pesanan,
      nama_pemesan: r.nama_pemesan,
      tanggal_pesanan: r.tanggal_pesanan,
      catatan: r.catatan || '',
      biaya_tambahan: Number(r.biaya_tambahan) || 0,
      keterangan_tambahan: r.keterangan_tambahan || '',
      created_at: r.created_at,
      updated_at: r.updated_at,
      items: items.map((it) => ({
        id: it.id,
        order_id: it.order_id,
        product_id: it.product_id,
        nama_produk: it.nama_produk,
        harga: Number(it.harga) || 0,
        jumlah: Number(it.jumlah) || 1,
        subtotal: Number(it.subtotal) || 0
      }))
    }
  }
}

export default new InvoiceRepository()
