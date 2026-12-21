import { defineStore } from 'pinia'
import { getDB } from '../database/MobileDB'

export interface Product {
  id?: number
  nama_produk: string
  deskripsi?: string
  harga: number
  satuan: string
  status: 'aktif' | 'nonaktif'
  created_at?: string
  updated_at?: string
}

interface ProductState {
  items: Product[]
  loading: boolean
  error: string | null
}

const getApi = () => {
  const api = window as any
  return api.api
}

export const useProductStore = defineStore('product', {
  state: (): ProductState => ({
    items: [],
    loading: false,
    error: null
  }),

  getters: {
    activeProducts: (state) => state.items.filter((p) => p.status === 'aktif'),
    getProductById: (state) => (id: number) => state.items.find((p) => p.id === id)
  },

  actions: {
    async fetchProducts() {
      this.loading = true
      this.error = null
      try {
        const api = getApi()
        if (api?.product?.getAll) {
          const res = await api.product.getAll()
          if (res.success) this.items = res.data
          else throw new Error(res.message)
        } else {
          const db = getDB()
          const res = await db.query('SELECT * FROM products ORDER BY id DESC')
          this.items = (res.values as any[] || []).map((r) => ({
            id: r.id,
            nama_produk: r.nama_produk,
            deskripsi: r.deskripsi || '',
            harga: Number(r.harga) || 0,
            satuan: r.satuan || 'pcs',
            status: r.status === 'nonaktif' ? 'nonaktif' : 'aktif',
            created_at: r.created_at,
            updated_at: r.updated_at
          }))
        }
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Gagal memuat data produk'
      } finally {
        this.loading = false
      }
    },

    async addProduct(product: Product) {
      try {
        const api = getApi()
        let newProduct: Product

        if (api?.product?.create) {
          const res = await api.product.create(product)
          if (!res.success) throw new Error(res.message)
          newProduct = res.data
        } else {
          const db = getDB()
          const res = await db.run(
            `INSERT INTO products (nama_produk, deskripsi, harga, satuan, status) VALUES (?, ?, ?, ?, ?)`,
            [
              product.nama_produk.trim(),
              product.deskripsi?.trim() || '',
              Number(product.harga) || 0,
              product.satuan?.trim() || 'pcs',
              product.status === 'nonaktif' ? 'nonaktif' : 'aktif'
            ]
          )
          const inserted = await db.query('SELECT * FROM products WHERE id = ?', [
            res.changes?.lastId
          ])
          const r = inserted.values![0]
          newProduct = {
            id: r.id,
            nama_produk: r.nama_produk,
            deskripsi: r.deskripsi || '',
            harga: Number(r.harga) || 0,
            satuan: r.satuan || 'pcs',
            status: r.status === 'nonaktif' ? 'nonaktif' : 'aktif',
            created_at: r.created_at,
            updated_at: r.updated_at
          }
        }

        this.items.unshift(newProduct)
        return newProduct
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Gagal menambah produk'
        throw err
      }
    },

    async updateProduct(id: number, product: Partial<Product>) {
      try {
        const api = getApi()
        let updatedProduct: Product

        if (api?.product?.update) {
          const res = await api.product.update(id, product)
          if (!res.success) throw new Error(res.message)
          updatedProduct = res.data
        } else {
          const db = getDB()
          await db.run(
            `
            UPDATE products
            SET
              nama_produk = COALESCE(?, nama_produk),
              deskripsi = COALESCE(?, deskripsi),
              harga = COALESCE(?, harga),
              satuan = COALESCE(?, satuan),
              status = COALESCE(?, status),
              updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `,
            [
              product.nama_produk?.trim() ?? null,
              product.deskripsi?.trim() ?? null,
              product.harga !== undefined ? Number(product.harga) : null,
              product.satuan?.trim() ?? null,
              product.status ?? null,
              id
            ]
          )
          const updated = await db.query('SELECT * FROM products WHERE id = ?', [id])
          const r = updated.values![0]
          updatedProduct = {
            id: r.id,
            nama_produk: r.nama_produk,
            deskripsi: r.deskripsi || '',
            harga: Number(r.harga) || 0,
            satuan: r.satuan || 'pcs',
            status: r.status === 'nonaktif' ? 'nonaktif' : 'aktif',
            created_at: r.created_at,
            updated_at: r.updated_at
          }
        }

        const idx = this.items.findIndex((p) => p.id === id)
        if (idx !== -1) this.items[idx] = updatedProduct
        return updatedProduct
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Gagal memperbarui produk'
        throw err
      }
    },

    async deleteProduct(id: number) {
      try {
        const api = getApi()
        if (api?.product?.delete) {
          const res = await api.product.delete(id)
          if (!res.success) throw new Error(res.message)
        } else {
          const db = getDB()
          const used = await db.query(
            'SELECT COUNT(*) as cnt FROM order_items WHERE product_id = ?',
            [id]
          )
          if (used.values && used.values[0]?.cnt > 0) {
            throw new Error(
              'Produk sudah digunakan dalam transaksi pesanan. Silakan nonaktifkan status produk ini saja.'
            )
          }
          await db.run('DELETE FROM products WHERE id = ?', [id])
        }

        const idx = this.items.findIndex((p) => p.id === id)
        if (idx !== -1) this.items.splice(idx, 1)
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Gagal menghapus produk'
        throw err
      }
    }
  }
})
