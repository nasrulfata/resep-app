import { BaseRepository } from './BaseRepository'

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

class OrderRepository extends BaseRepository {
  getAll(): Order[] {
    const rows = this.db
      .prepare(`
        SELECT o.*, i.id as invoice_id, i.nomor_invoice
        FROM orders o
        LEFT JOIN invoices i ON i.order_id = o.id
        ORDER BY o.id DESC
      `)
      .all() as any[]

    const itemsStmt = this.db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')

    return rows.map((r) => {
      const items = itemsStmt.all(r.id) as any[]
      return this.mapRow(r, items)
    })
  }

  findById(id: number): Order | undefined {
    const row = this.db
      .prepare(`
        SELECT o.*, i.id as invoice_id, i.nomor_invoice
        FROM orders o
        LEFT JOIN invoices i ON i.order_id = o.id
        WHERE o.id = ?
      `)
      .get(id) as any

    if (!row) return undefined
    const items = this.db
      .prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id ASC')
      .all(id) as any[]

    return this.mapRow(row, items)
  }

  private generateKodePesanan(): string {
    const row = this.db
      .prepare('SELECT MAX(id) as maxId FROM orders')
      .get() as { maxId: number | null }
    let nextNum = (row?.maxId || 0) + 1
    let kode = `ORD-${String(nextNum).padStart(4, '0')}`
    while (this.db.prepare('SELECT id FROM orders WHERE kode_pesanan = ?').get(kode)) {
      nextNum++
      kode = `ORD-${String(nextNum).padStart(4, '0')}`
    }
    return kode
  }

  create(data: Omit<Order, 'id' | 'kode_pesanan' | 'total'>): Order {
    if (!data.nama_pemesan || !data.nama_pemesan.trim()) {
      throw new Error('Nama pemesan wajib diisi')
    }
    if (!data.tanggal_pesanan) {
      throw new Error('Tanggal pesanan wajib diisi')
    }
    if (!Array.isArray(data.items) || data.items.length === 0) {
      throw new Error('Pesanan harus memiliki minimal 1 produk')
    }

    const tx = this.db.transaction(() => {
      const getProduct = this.db.prepare('SELECT * FROM products WHERE id = ?')
      const validatedItems: OrderItem[] = []
      let computedTotal = 0

      for (const item of data.items) {
        const product = getProduct.get(item.product_id) as any
        if (!product) {
          throw new Error(`Produk dengan ID ${item.product_id} tidak ditemukan`)
        }
        if (product.status !== 'aktif') {
          throw new Error(`Produk "${product.nama_produk}" sedang nonaktif`)
        }

        const jumlah = Math.floor(Number(item.jumlah))
        if (isNaN(jumlah) || jumlah < 1) {
          throw new Error(`Jumlah item untuk "${product.nama_produk}" minimal 1`)
        }

        // Snapshot nama_produk and harga from Master Produk
        const harga = Number(product.harga)
        const subtotal = harga * jumlah
        computedTotal += subtotal

        validatedItems.push({
          product_id: product.id,
          nama_produk: product.nama_produk,
          harga,
          jumlah,
          subtotal
        })
      }

      const kodePesanan = this.generateKodePesanan()
      const biayaTambahan = Math.max(0, Number(data.biaya_tambahan) || 0)
      const keteranganTambahan = biayaTambahan > 0 ? (data.keterangan_tambahan?.trim() || 'Biaya Kardus / Tambahan') : ''
      computedTotal += biayaTambahan

      const orderInfo = this.db
        .prepare(`
          INSERT INTO orders (kode_pesanan, nama_pemesan, tanggal_pesanan, catatan, biaya_tambahan, keterangan_tambahan, total)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          kodePesanan,
          data.nama_pemesan.trim(),
          data.tanggal_pesanan,
          data.catatan?.trim() || '',
          biayaTambahan,
          keteranganTambahan,
          computedTotal
        )

      const orderId = orderInfo.lastInsertRowid as number
      const insertItem = this.db.prepare(`
        INSERT INTO order_items (order_id, product_id, nama_produk, harga, jumlah, subtotal)
        VALUES (?, ?, ?, ?, ?, ?)
      `)

      for (const vi of validatedItems) {
        insertItem.run(orderId, vi.product_id, vi.nama_produk, vi.harga, vi.jumlah, vi.subtotal)
      }

      return orderId
    })

    const newId = tx()
    return this.findById(newId)!
  }

  update(id: number, data: Partial<Order>): Order {
    const existing = this.findById(id)
    if (!existing) {
      throw new Error('Pesanan tidak ditemukan')
    }
    if (existing.invoice_id) {
      throw new Error('Pesanan yang sudah memiliki invoice tidak dapat diubah')
    }

    const namaPemesan = data.nama_pemesan !== undefined ? data.nama_pemesan.trim() : existing.nama_pemesan
    if (!namaPemesan) {
      throw new Error('Nama pemesan wajib diisi')
    }
    const tanggalPesanan = data.tanggal_pesanan || existing.tanggal_pesanan
    const items = data.items || existing.items
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Pesanan harus memiliki minimal 1 produk')
    }

    const tx = this.db.transaction(() => {
      const getProduct = this.db.prepare('SELECT * FROM products WHERE id = ?')
      const existingItemsById = new Map<number, OrderItem>()
      for (const ei of existing.items) {
        if (ei.id) existingItemsById.set(ei.id, ei)
      }

      const validatedItems: OrderItem[] = []
      let computedTotal = 0

      for (const item of items) {
        const jumlah = Math.floor(Number(item.jumlah))
        if (isNaN(jumlah) || jumlah < 1) {
          throw new Error('Jumlah item minimal 1')
        }

        const prevItem = item.id ? existingItemsById.get(item.id) : undefined
        let namaProduk: string
        let harga: number

        if (prevItem && prevItem.product_id === item.product_id) {
          namaProduk = prevItem.nama_produk
          harga = prevItem.harga
        } else {
          const product = getProduct.get(item.product_id) as any
          if (!product) {
            throw new Error(`Produk dengan ID ${item.product_id} tidak ditemukan`)
          }
          if (product.status !== 'aktif') {
            throw new Error(`Produk "${product.nama_produk}" sedang nonaktif`)
          }
          namaProduk = product.nama_produk
          harga = Number(product.harga)
        }

        const subtotal = harga * jumlah
        computedTotal += subtotal

        validatedItems.push({
          product_id: item.product_id,
          nama_produk: namaProduk,
          harga,
          jumlah,
          subtotal
        })
      }

      const biayaTambahan =
        data.biaya_tambahan !== undefined
          ? Math.max(0, Number(data.biaya_tambahan) || 0)
          : existing.biaya_tambahan || 0
      const keteranganTambahan =
        biayaTambahan > 0
          ? (data.keterangan_tambahan !== undefined
              ? data.keterangan_tambahan.trim()
              : existing.keterangan_tambahan || 'Biaya Kardus / Tambahan')
          : ''
      computedTotal += biayaTambahan

      this.db
        .prepare(`
          UPDATE orders
          SET
            nama_pemesan = ?,
            tanggal_pesanan = ?,
            catatan = ?,
            biaya_tambahan = ?,
            keterangan_tambahan = ?,
            total = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(
          namaPemesan,
          tanggalPesanan,
          data.catatan !== undefined ? data.catatan.trim() : existing.catatan || '',
          biayaTambahan,
          keteranganTambahan,
          computedTotal,
          id
        )

      this.db.prepare('DELETE FROM order_items WHERE order_id = ?').run(id)

      const insertItem = this.db.prepare(`
        INSERT INTO order_items (order_id, product_id, nama_produk, harga, jumlah, subtotal)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      for (const vi of validatedItems) {
        insertItem.run(id, vi.product_id, vi.nama_produk, vi.harga, vi.jumlah, vi.subtotal)
      }
    })

    tx()
    return this.findById(id)!
  }

  delete(id: number) {
    const existing = this.findById(id)
    if (!existing) {
      throw new Error('Pesanan tidak ditemukan')
    }
    if (existing.invoice_id) {
      throw new Error('Pesanan yang sudah memiliki invoice tidak dapat dihapus')
    }

    return this.db.prepare('DELETE FROM orders WHERE id = ?').run(id)
  }

  private mapRow(r: any, items: any[]): Order {
    return {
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

export default new OrderRepository()
