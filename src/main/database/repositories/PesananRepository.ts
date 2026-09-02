import { BaseRepository } from './BaseRepository'

export interface Pesanan {
  id?: number
  namaPemesan: string
  noTelp?: string
  resepId: number
  namaResep: string
  jumlah: number
  hargaSatuan: number
  totalHarga: number
  hpp: number
  totalHpp: number
  keuntungan: number
  tanggalPesanan: string
  tanggalKirim: string
  waktuKirim?: string
  statusProduksi?: 'menunggu' | 'proses' | 'selesai'
  statusPengiriman?: 'belum_dikirim' | 'dikirim' | 'diambil'
  statusPembayaran?: 'belum_lunas' | 'dp' | 'lunas'
  catatan?: string
  createdAt?: string
  updatedAt?: string
}

class PesananRepository extends BaseRepository {
  getAll(): Pesanan[] {
    const rows = this.db
      .prepare('SELECT * FROM pesanan ORDER BY tanggal_kirim ASC, waktu_kirim ASC')
      .all() as any[]
    
    return rows.map(r => this.mapRow(r))
  }

  findById(id: number): Pesanan | undefined {
    const r = this.db
      .prepare('SELECT * FROM pesanan WHERE id = ?')
      .get(id) as any
    return r ? this.mapRow(r) : undefined
  }

  create(data: Pesanan): Pesanan {
    const info = this.db
      .prepare(`
        INSERT INTO pesanan (
          nama_pemesan, no_telp, resep_id, nama_resep, jumlah, harga_satuan,
          total_harga, hpp, total_hpp, keuntungan, tanggal_pesanan,
          tanggal_kirim, waktu_kirim, status_produksi, status_pengiriman,
          status_pembayaran, catatan
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        data.namaPemesan,
        data.noTelp || '',
        data.resepId,
        data.namaResep,
        data.jumlah,
        data.hargaSatuan,
        data.totalHarga,
        data.hpp,
        data.totalHpp,
        data.keuntungan,
        data.tanggalPesanan,
        data.tanggalKirim,
        data.waktuKirim || '',
        data.statusProduksi || 'menunggu',
        data.statusPengiriman || 'belum_dikirim',
        data.statusPembayaran || 'belum_lunas',
        data.catatan || ''
      )
    
    return this.findById(info.lastInsertRowid as number)!
  }

  update(id: number, data: Partial<Pesanan>): Pesanan | undefined {
    this.db
      .prepare(`
        UPDATE pesanan
        SET
          nama_pemesan = COALESCE(?, nama_pemesan),
          no_telp = COALESCE(?, no_telp),
          resep_id = COALESCE(?, resep_id),
          nama_resep = COALESCE(?, nama_resep),
          jumlah = COALESCE(?, jumlah),
          harga_satuan = COALESCE(?, harga_satuan),
          total_harga = COALESCE(?, total_harga),
          hpp = COALESCE(?, hpp),
          total_hpp = COALESCE(?, total_hpp),
          keuntungan = COALESCE(?, keuntungan),
          tanggal_pesanan = COALESCE(?, tanggal_pesanan),
          tanggal_kirim = COALESCE(?, tanggal_kirim),
          waktu_kirim = COALESCE(?, waktu_kirim),
          status_produksi = COALESCE(?, status_produksi),
          status_pengiriman = COALESCE(?, status_pengiriman),
          status_pembayaran = COALESCE(?, status_pembayaran),
          catatan = COALESCE(?, catatan),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `)
      .run(
        data.namaPemesan ?? null,
        data.noTelp ?? null,
        data.resepId ?? null,
        data.namaResep ?? null,
        data.jumlah ?? null,
        data.hargaSatuan ?? null,
        data.totalHarga ?? null,
        data.hpp ?? null,
        data.totalHpp ?? null,
        data.keuntungan ?? null,
        data.tanggalPesanan ?? null,
        data.tanggalKirim ?? null,
        data.waktuKirim ?? null,
        data.statusProduksi ?? null,
        data.statusPengiriman ?? null,
        data.statusPembayaran ?? null,
        data.catatan ?? null,
        id
      )
    
    return this.findById(id)
  }

  delete(id: number) {
    return this.db
      .prepare('DELETE FROM pesanan WHERE id = ?')
      .run(id)
  }

  private mapRow(r: any): Pesanan {
    return {
      id: r.id,
      namaPemesan: r.nama_pemesan,
      noTelp: r.no_telp,
      resepId: r.resep_id,
      namaResep: r.nama_resep,
      jumlah: r.jumlah,
      hargaSatuan: r.harga_satuan,
      totalHarga: r.total_harga,
      hpp: r.hpp,
      totalHpp: r.total_hpp,
      keuntungan: r.keuntungan,
      tanggalPesanan: r.tanggal_pesanan,
      tanggalKirim: r.tanggal_kirim,
      waktuKirim: r.waktu_kirim,
      statusProduksi: r.status_produksi,
      statusPengiriman: r.status_pengiriman,
      statusPembayaran: r.status_pembayaran,
      catatan: r.catatan,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }
  }
}

export default new PesananRepository()
