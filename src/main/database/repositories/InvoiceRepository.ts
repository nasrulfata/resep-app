import { BaseRepository } from './BaseRepository'
import ProfilRepository from './ProfilRepository'

export interface InvoicePaymentInfo {
  namaBank?: string
  nomorRekening?: string
  atasNama?: string
  fotoQris?: string
}

export interface InvoiceItem {
  id?: number
  product_id?: number
  nama_produk: string
  harga: number
  jumlah: number
  subtotal: number
}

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
  paymentInfo?: InvoicePaymentInfo
  items?: InvoiceItem[]
  created_at?: string
  updated_at?: string
}

class InvoiceRepository extends BaseRepository {
  getAll(): Invoice[] {
    const rows = this.db
      .prepare(`
        SELECT
          i.*,
          p.kode_pesanan,
          p.nama_pemesan,
          p.tanggal_pesanan,
          p.catatan,
          p.biaya_tambahan,
          p.keterangan_tambahan,
          p.resep_id,
          p.nama_resep,
          p.harga_satuan,
          p.jumlah
        FROM invoices i
        INNER JOIN pesanan p ON p.id = i.pesanan_id
        ORDER BY i.id DESC
      `)
      .all() as any[]

    const itemsStmt = this.db.prepare('SELECT * FROM pesanan_items WHERE pesanan_id = ? ORDER BY id ASC')
    const paymentInfo = ProfilRepository.getPaymentInfo()

    return rows.map((r) => {
      const items = itemsStmt.all(r.pesanan_id) as any[]
      return this.mapRow(r, items, paymentInfo)
    })
  }

  findById(id: number): Invoice | undefined {
    const row = this.db
      .prepare(`
        SELECT
          i.*,
          p.kode_pesanan,
          p.nama_pemesan,
          p.tanggal_pesanan,
          p.catatan,
          p.biaya_tambahan,
          p.keterangan_tambahan,
          p.resep_id,
          p.nama_resep,
          p.harga_satuan,
          p.jumlah
        FROM invoices i
        INNER JOIN pesanan p ON p.id = i.pesanan_id
        WHERE i.id = ?
      `)
      .get(id) as any

    if (!row) return undefined
    const items = this.db
      .prepare('SELECT * FROM pesanan_items WHERE pesanan_id = ? ORDER BY id ASC')
      .all(row.pesanan_id) as any[]
    const paymentInfo = ProfilRepository.getPaymentInfo()

    return this.mapRow(row, items, paymentInfo)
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

  generateFromOrder(pesananId: number, tanggalInvoice?: string): Invoice {
    const pesanan = this.db
      .prepare('SELECT * FROM pesanan WHERE id = ?')
      .get(pesananId) as any

    if (!pesanan) {
      throw new Error('Pesanan tidak ditemukan')
    }

    const existingInv = this.db
      .prepare('SELECT id FROM invoices WHERE pesanan_id = ?')
      .get(pesananId) as any

    if (existingInv) {
      throw new Error('Pesanan ini sudah memiliki invoice')
    }

    const items = this.db
      .prepare('SELECT * FROM pesanan_items WHERE pesanan_id = ?')
      .all(pesananId) as any[]

    let itemsSubtotal = 0
    if (items.length > 0) {
      itemsSubtotal = items.reduce((sum, it) => sum + Number(it.harga_satuan) * Number(it.jumlah), 0)
    } else {
      itemsSubtotal = Number(pesanan.harga_satuan || 0) * Number(pesanan.jumlah || 1)
    }

    const validatedTotal = itemsSubtotal + (Number(pesanan.biaya_tambahan) || 0)
    const tglInvoice = tanggalInvoice || new Date().toISOString().split('T')[0]
    const nomorInvoice = this.generateNomorInvoice()

    const info = this.db
      .prepare(`
        INSERT INTO invoices (nomor_invoice, pesanan_id, tanggal_invoice, total)
        VALUES (?, ?, ?, ?)
      `)
      .run(nomorInvoice, pesananId, tglInvoice, validatedTotal)

    return this.findById(info.lastInsertRowid as number)!
  }

  private mapRow(r: any, items: any[], paymentInfo?: InvoicePaymentInfo): Invoice {
    const mappedItems: InvoiceItem[] =
      items.length > 0
        ? items.map((it) => ({
            id: it.id,
            product_id: it.resep_id,
            nama_produk: it.nama_resep,
            harga: Number(it.harga_satuan) || 0,
            jumlah: Number(it.jumlah) || 1,
            subtotal: Number(it.subtotal) || 0
          }))
        : [
            {
              product_id: r.resep_id,
              nama_produk: r.nama_resep,
              harga: Number(r.harga_satuan) || 0,
              jumlah: Number(r.jumlah) || 1,
              subtotal: (Number(r.harga_satuan) || 0) * (Number(r.jumlah) || 1)
            }
          ]

    return {
      id: r.id,
      nomor_invoice: r.nomor_invoice,
      order_id: r.pesanan_id,
      tanggal_invoice: r.tanggal_invoice,
      total: Number(r.total) || 0,
      kode_pesanan: r.kode_pesanan || `ORD-${String(r.pesanan_id).padStart(4, '0')}`,
      nama_pemesan: r.nama_pemesan,
      tanggal_pesanan: r.tanggal_pesanan,
      catatan: r.catatan || '',
      biaya_tambahan: Number(r.biaya_tambahan) || 0,
      keterangan_tambahan: r.keterangan_tambahan || '',
      paymentInfo,
      created_at: r.created_at,
      updated_at: r.updated_at,
      items: mappedItems
    }
  }
}

export default new InvoiceRepository()
