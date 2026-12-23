import { defineStore } from 'pinia'
import { getDB } from '../database/MobileDB'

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
          const rows = (res.values as any[]) || []
          const loaded: Invoice[] = []

          const payRes = await db.query(`
            SELECT nama_bank, nomor_rekening, atas_nama, foto_qris
            FROM profil
            WHERE COALESCE(nomor_rekening, '') != '' OR COALESCE(foto_qris, '') != ''
            ORDER BY id ASC
            LIMIT 1
          `)
          const payRow = payRes.values?.[0] as any
          const paymentInfo: InvoicePaymentInfo | undefined = payRow
            ? {
                namaBank: payRow.nama_bank || '',
                nomorRekening: payRow.nomor_rekening || '',
                atasNama: payRow.atas_nama || '',
                fotoQris: payRow.foto_qris || ''
              }
            : undefined

          for (const r of rows) {
            const itemsRes = await db.query(
              'SELECT * FROM pesanan_items WHERE pesanan_id = ? ORDER BY id ASC',
              [r.pesanan_id]
            )
            const rawItems = (itemsRes.values as any[]) || []
            const mappedItems: InvoiceItem[] =
              rawItems.length > 0
                ? rawItems.map((it) => ({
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

            loaded.push({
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

    async generateInvoice(pesananId: number, tanggalInvoice?: string) {
      try {
        const api = getApi()
        let newInvoice: Invoice

        if (api?.invoice?.generate) {
          const res = await api.invoice.generate(pesananId, tanggalInvoice)
          if (!res.success) throw new Error(res.message)
          newInvoice = res.data
        } else {
          const db = getDB()
          const existing = await db.query('SELECT id FROM invoices WHERE pesanan_id = ?', [pesananId])
          if (existing.values && existing.values.length > 0) {
            throw new Error('Pesanan ini sudah memiliki invoice')
          }

          const pRes = await db.query('SELECT * FROM pesanan WHERE id = ?', [pesananId])
          const pesanan = pRes.values?.[0]
          if (!pesanan) throw new Error('Pesanan tidak ditemukan')

          const itemsRes = await db.query('SELECT * FROM pesanan_items WHERE pesanan_id = ?', [
            pesananId
          ])
          const items = (itemsRes.values as any[]) || []

          const itemsSubtotal =
            items.length > 0
              ? items.reduce((sum, it) => sum + Number(it.harga_satuan) * Number(it.jumlah), 0)
              : Number(pesanan.harga_satuan || 0) * Number(pesanan.jumlah || 1)

          const biayaTambahan = Number(pesanan.biaya_tambahan || 0)
          const validatedTotal = itemsSubtotal + biayaTambahan

          const maxRes = await db.query('SELECT MAX(id) as maxId FROM invoices')
          const nextNum = ((maxRes.values?.[0]?.maxId as number) || 0) + 1
          const nomorInvoice = `INV-${String(nextNum).padStart(4, '0')}`
          const tglInv = tanggalInvoice || new Date().toISOString().split('T')[0]

          await db.run(
            `INSERT INTO invoices (nomor_invoice, pesanan_id, tanggal_invoice, total) VALUES (?, ?, ?, ?)`,
            [nomorInvoice, pesananId, tglInv, validatedTotal]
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
