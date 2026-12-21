import { BaseRepository } from './BaseRepository'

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

class ProductRepository extends BaseRepository {
  getAll(): Product[] {
    const rows = this.db
      .prepare('SELECT * FROM products ORDER BY id DESC')
      .all() as any[]
    return rows.map((r) => this.mapRow(r))
  }

  findById(id: number): Product | undefined {
    const row = this.db
      .prepare('SELECT * FROM products WHERE id = ?')
      .get(id) as any
    return row ? this.mapRow(row) : undefined
  }

  create(data: Product): Product {
    if (!data.nama_produk || !data.nama_produk.trim()) {
      throw new Error('Nama produk wajib diisi')
    }
    const harga = Number(data.harga)
    if (isNaN(harga) || harga < 0) {
      throw new Error('Harga produk tidak valid')
    }

    const info = this.db
      .prepare(`
        INSERT INTO products (nama_produk, deskripsi, harga, satuan, status)
        VALUES (?, ?, ?, ?, ?)
      `)
      .run(
        data.nama_produk.trim(),
        data.deskripsi?.trim() || '',
        harga,
        data.satuan?.trim() || 'pcs',
        data.status === 'nonaktif' ? 'nonaktif' : 'aktif'
      )

    return this.findById(info.lastInsertRowid as number)!
  }

  update(id: number, data: Partial<Product>): Product | undefined {
    const existing = this.findById(id)
    if (!existing) {
      throw new Error('Produk tidak ditemukan')
    }

    const nama = data.nama_produk !== undefined ? data.nama_produk.trim() : existing.nama_produk
    if (!nama) {
      throw new Error('Nama produk wajib diisi')
    }
    const harga = data.harga !== undefined ? Number(data.harga) : existing.harga
    if (isNaN(harga) || harga < 0) {
      throw new Error('Harga produk tidak valid')
    }

    this.db
      .prepare(`
        UPDATE products
        SET
          nama_produk = ?,
          deskripsi = ?,
          harga = ?,
          satuan = ?,
          status = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `)
      .run(
        nama,
        data.deskripsi !== undefined ? data.deskripsi.trim() : existing.deskripsi || '',
        harga,
        data.satuan !== undefined ? data.satuan.trim() || 'pcs' : existing.satuan,
        data.status !== undefined ? (data.status === 'nonaktif' ? 'nonaktif' : 'aktif') : existing.status,
        id
      )

    return this.findById(id)
  }

  delete(id: number) {
    const used = this.db
      .prepare('SELECT COUNT(*) as cnt FROM order_items WHERE product_id = ?')
      .get(id) as { cnt: number }

    if (used && used.cnt > 0) {
      throw new Error(
        'Produk sudah digunakan dalam transaksi pesanan. Silakan nonaktifkan status produk ini saja.'
      )
    }

    return this.db.prepare('DELETE FROM products WHERE id = ?').run(id)
  }

  private mapRow(r: any): Product {
    return {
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
}

export default new ProductRepository()
