import { defineStore } from 'pinia'
import { getDB } from '../database/MobileDB'
import type { OrderItem } from './order'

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

interface InvoiceState {
  items: Invoice[]
  loading: boolean
  error: string | null
}

const getApi = () => {
  const api = window as any
  return api.api
}

export const useInvoiceStore = defineStore('invoice', {
  state: (): InvoiceState => ({
    items: [],
    loading: false,
    error: null
  }),

  actions: {
    async fetchInvoices() {
      this.loading = true
      this.error = null
      try {
        const api = getApi()
        if (api?.invoice?.getAll) {
          const res = await api.invoice.getAll()
          if (res.success) this.items = res.data
          else throw new Error(res.message)
        } else {
          const db = getDB()
          const res = await db.query(`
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
          const rows = (res.values as any[]) || []
          const loaded: Invoice[] = []

          for (const r of rows) {
            const itemsRes = await db.query(
              'SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC',
              [r.order_id]
            )
            loaded.push({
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
              items: ((itemsRes.values as any[]) || []).map((it) => ({
                id: it.id,
                order_id: it.order_id,
                product_id: it.product_id,
                nama_produk: it.nama_produk,
                harga: Number(it.harga) || 0,
                jumlah: Number(it.jumlah) || 1,
                subtotal: Number(it.subtotal) || 0
              }))
            })
          }
          this.items = loaded
        }
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Gagal memuat data invoice'
      } finally {
        this.loading = false
      }
    },

    async generateInvoice(orderId: number, tanggalInvoice?: string) {
      try {
        const api = getApi()
        let newInvoice: Invoice

        if (api?.invoice?.generate) {
          const res = await api.invoice.generate(orderId, tanggalInvoice)
          if (!res.success) throw new Error(res.message)
          newInvoice = res.data
        } else {
          const db = getDB()
          const existing = await db.query('SELECT id FROM invoices WHERE order_id = ?', [orderId])
          if (existing.values && existing.values.length > 0) {
            throw new Error('Pesanan ini sudah memiliki invoice')
          }

          const itemsRes = await db.query('SELECT * FROM order_items WHERE order_id = ?', [orderId])
          const items = (itemsRes.values as any[]) || []
          if (items.length === 0) throw new Error('Pesanan tidak memiliki detail produk')

          const orderRes = await db.query('SELECT biaya_tambahan FROM orders WHERE id = ?', [orderId])
          const biayaTambahan = Number(orderRes.values?.[0]?.biaya_tambahan || 0)

          const validatedTotal =
            items.reduce((sum, it) => sum + Number(it.harga) * Number(it.jumlah), 0) +
            biayaTambahan
          const maxRes = await db.query('SELECT MAX(id) as maxId FROM invoices')
          const nextNum = ((maxRes.values?.[0]?.maxId as number) || 0) + 1
          const nomorInvoice = `INV-${String(nextNum).padStart(4, '0')}`
          const tglInv = tanggalInvoice || new Date().toISOString().split('T')[0]

          await db.run(
            `INSERT INTO invoices (nomor_invoice, order_id, tanggal_invoice, total) VALUES (?, ?, ?, ?)`,
            [nomorInvoice, orderId, tglInv, validatedTotal]
          )

          await this.fetchInvoices()
          return this.items[0]
        }

        this.items.unshift(newInvoice)
        return newInvoice
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Gagal membuat invoice'
        throw err
      }
    },

    async printInvoice(invoiceId: number) {
      const api = getApi()
      if (api?.invoice?.print) {
        return await api.invoice.print(invoiceId)
      }
      return { success: false, fallbackPrint: true }
    },

    async downloadPdf(invoiceId: number) {
      const api = getApi()
      if (api?.invoice?.downloadPdf) {
        return await api.invoice.downloadPdf(invoiceId)
      }
      return { success: false, fallbackPrint: true }
    }
  }
})
