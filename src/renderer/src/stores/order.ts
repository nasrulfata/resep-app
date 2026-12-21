import { defineStore } from 'pinia'
import { getDB } from '../database/MobileDB'

export interface OrderItem {
  id?: number
  order_id?: number
  product_id: number
  nama_produk: string
  harga: number
  jumlah: number
  subtotal: number
}

export interface Order {
  id?: number
  kode_pesanan: string
  nama_pemesan: string
  tanggal_pesanan: string
  catatan?: string
  biaya_tambahan?: number
  keterangan_tambahan?: string
  total: number
  items: OrderItem[]
  invoice_id?: number | null
  nomor_invoice?: string | null
  created_at?: string
  updated_at?: string
}

interface OrderState {
  items: Order[]
  loading: boolean
  error: string | null
}

const getApi = () => {
  const api = window as any
  return api.api
}

export const useOrderStore = defineStore('order', {
  state: (): OrderState => ({
    items: [],
    loading: false,
    error: null
  }),

  getters: {
    ordersWithoutInvoice: (state) => state.items.filter((o) => !o.invoice_id)
  },

  actions: {
    async fetchOrders() {
      this.loading = true
      this.error = null
      try {
        const api = getApi()
        if (api?.order?.getAll) {
          const res = await api.order.getAll()
          if (res.success) this.items = res.data
          else throw new Error(res.message)
        } else {
          const db = getDB()
          const res = await db.query(`
            SELECT o.*, i.id as invoice_id, i.nomor_invoice
            FROM orders o
            LEFT JOIN invoices i ON i.order_id = o.id
            ORDER BY o.id DESC
          `)
          const rows = (res.values as any[]) || []
          const loaded: Order[] = []

          for (const r of rows) {
            const itemsRes = await db.query(
              'SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC',
              [r.id]
            )
            loaded.push({
              id: r.id,
              kode_pesanan: r.kode_pesanan,
              nama_pemesan: r.nama_pemesan,
              tanggal_pesanan: r.tanggal_pesanan,
              catatan: r.catatan || '',
              biaya_tambahan: Number(r.biaya_tambahan) || 0,
              keterangan_tambahan: r.keterangan_tambahan || '',
              total: Number(r.total) || 0,
              invoice_id: r.invoice_id || null,
              nomor_invoice: r.nomor_invoice || null,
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
        this.error = err instanceof Error ? err.message : 'Gagal memuat data pesanan'
      } finally {
        this.loading = false
      }
    },

    async addOrder(order: Omit<Order, 'id' | 'kode_pesanan' | 'total'>) {
      try {
        const api = getApi()
        let newOrder: Order

        if (api?.order?.create) {
          const res = await api.order.create(order)
          if (!res.success) throw new Error(res.message)
          newOrder = res.data
        } else {
          const db = getDB()
          const maxRes = await db.query('SELECT MAX(id) as maxId FROM orders')
          let nextNum = ((maxRes.values?.[0]?.maxId as number) || 0) + 1
          const kodePesanan = `ORD-${String(nextNum).padStart(4, '0')}`

          const validatedItems: OrderItem[] = []
          let computedTotal = 0

          for (const it of order.items) {
            const pRes = await db.query('SELECT * FROM products WHERE id = ?', [it.product_id])
            const prod = pRes.values?.[0]
            if (!prod) throw new Error('Produk tidak ditemukan')
            if (prod.status !== 'aktif') throw new Error(`Produk "${prod.nama_produk}" nonaktif`)
            const jumlah = Math.floor(Number(it.jumlah))
            const harga = Number(prod.harga)
            const subtotal = harga * jumlah
            computedTotal += subtotal
            validatedItems.push({
              product_id: prod.id,
              nama_produk: prod.nama_produk,
              harga,
              jumlah,
              subtotal
            })
          }

          const biayaTambahan = Math.max(0, Number(order.biaya_tambahan) || 0)
          const keteranganTambahan =
            biayaTambahan > 0
              ? (order.keterangan_tambahan?.trim() || 'Biaya Kardus / Tambahan')
              : ''
          computedTotal += biayaTambahan

          const insertRes = await db.run(
            `INSERT INTO orders (kode_pesanan, nama_pemesan, tanggal_pesanan, catatan, biaya_tambahan, keterangan_tambahan, total) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
              kodePesanan,
              order.nama_pemesan.trim(),
              order.tanggal_pesanan,
              order.catatan?.trim() || '',
              biayaTambahan,
              keteranganTambahan,
              computedTotal
            ]
          )
          const orderId = insertRes.changes?.lastId as number

          for (const vi of validatedItems) {
            await db.run(
              `INSERT INTO order_items (order_id, product_id, nama_produk, harga, jumlah, subtotal) VALUES (?, ?, ?, ?, ?, ?)`,
              [orderId, vi.product_id, vi.nama_produk, vi.harga, vi.jumlah, vi.subtotal]
            )
          }

          await this.fetchOrders()
          newOrder = this.items.find((o) => o.id === orderId)!
          return newOrder
        }

        this.items.unshift(newOrder)
        return newOrder
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Gagal membuat pesanan'
        throw err
      }
    },

    async updateOrder(id: number, order: Partial<Order>) {
      try {
        const api = getApi()
        let updatedOrder: Order

        if (api?.order?.update) {
          const res = await api.order.update(id, order)
          if (!res.success) throw new Error(res.message)
          updatedOrder = res.data
        } else {
          const db = getDB()
          const invCheck = await db.query('SELECT id FROM invoices WHERE order_id = ?', [id])
          if (invCheck.values && invCheck.values.length > 0) {
            throw new Error('Pesanan yang sudah memiliki invoice tidak dapat diubah')
          }

          const existing = this.items.find((o) => o.id === id)
          if (!existing) throw new Error('Pesanan tidak ditemukan')

          const items = order.items || existing.items
          const existingById = new Map<number, OrderItem>()
          existing.items.forEach((ei) => {
            if (ei.id) existingById.set(ei.id, ei)
          })

          const validatedItems: OrderItem[] = []
          let computedTotal = 0

          for (const it of items) {
            const jumlah = Math.floor(Number(it.jumlah))
            const prev = it.id ? existingById.get(it.id) : undefined
            let namaProduk: string
            let harga: number

            if (prev && prev.product_id === it.product_id) {
              namaProduk = prev.nama_produk
              harga = prev.harga
            } else {
              const pRes = await db.query('SELECT * FROM products WHERE id = ?', [it.product_id])
              const prod = pRes.values?.[0]
              if (!prod) throw new Error('Produk tidak ditemukan')
              namaProduk = prod.nama_produk
              harga = Number(prod.harga)
            }

            const subtotal = harga * jumlah
            computedTotal += subtotal
            validatedItems.push({
              product_id: it.product_id,
              nama_produk: namaProduk,
              harga,
              jumlah,
              subtotal
            })
          }

          const biayaTambahan =
            order.biaya_tambahan !== undefined
              ? Math.max(0, Number(order.biaya_tambahan) || 0)
              : existing.biaya_tambahan || 0
          const keteranganTambahan =
            biayaTambahan > 0
              ? (order.keterangan_tambahan !== undefined
                  ? order.keterangan_tambahan.trim()
                  : existing.keterangan_tambahan || 'Biaya Kardus / Tambahan')
              : ''
          computedTotal += biayaTambahan

          await db.run(
            `UPDATE orders SET nama_pemesan = ?, tanggal_pesanan = ?, catatan = ?, biaya_tambahan = ?, keterangan_tambahan = ?, total = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [
              (order.nama_pemesan ?? existing.nama_pemesan).trim(),
              order.tanggal_pesanan ?? existing.tanggal_pesanan,
              (order.catatan ?? existing.catatan ?? '').trim(),
              biayaTambahan,
              keteranganTambahan,
              computedTotal,
              id
            ]
          )

          await db.run('DELETE FROM order_items WHERE order_id = ?', [id])
          for (const vi of validatedItems) {
            await db.run(
              `INSERT INTO order_items (order_id, product_id, nama_produk, harga, jumlah, subtotal) VALUES (?, ?, ?, ?, ?, ?)`,
              [id, vi.product_id, vi.nama_produk, vi.harga, vi.jumlah, vi.subtotal]
            )
          }

          await this.fetchOrders()
          return this.items.find((o) => o.id === id)!
        }

        const idx = this.items.findIndex((o) => o.id === id)
        if (idx !== -1) this.items[idx] = updatedOrder
        return updatedOrder
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Gagal memperbarui pesanan'
        throw err
      }
    },

    async deleteOrder(id: number) {
      try {
        const api = getApi()
        if (api?.order?.delete) {
          const res = await api.order.delete(id)
          if (!res.success) throw new Error(res.message)
        } else {
          const db = getDB()
          const invCheck = await db.query('SELECT id FROM invoices WHERE order_id = ?', [id])
          if (invCheck.values && invCheck.values.length > 0) {
            throw new Error('Pesanan yang sudah memiliki invoice tidak dapat dihapus')
          }
          await db.run('DELETE FROM orders WHERE id = ?', [id])
        }

        const idx = this.items.findIndex((o) => o.id === id)
        if (idx !== -1) this.items.splice(idx, 1)
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Gagal menghapus pesanan'
        throw err
      }
    }
  }
})
