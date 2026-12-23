import { BaseRepository } from './BaseRepository'

export interface PesananItem {
  id?: number
  pesananId?: number
  resepId: number
  namaResep: string
  hargaSatuan: number
  hpp: number
  jumlah: number
  subtotal: number
  subtotalHpp: number
}

export interface Pesanan {
  id?: number
  kodePesanan?: string
  namaPemesan: string
  noTelp?: string
  resepId: number
  namaResep: string
  jumlah: number
  hargaSatuan: number
  biayaTambahan?: number
  keteranganTambahan?: string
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
  items?: PesananItem[]
  invoiceId?: number | null
  nomorInvoice?: string | null
  createdAt?: string
  updatedAt?: string
}

class PesananRepository extends BaseRepository {
  getAll(): Pesanan[] {
    const rows = this.db
      .prepare(`
        SELECT p.*, i.id as invoice_id, i.nomor_invoice
        FROM pesanan p
        LEFT JOIN invoices i ON i.pesanan_id = p.id
        ORDER BY p.tanggal_kirim ASC, p.waktu_kirim ASC, p.id DESC
      `)
      .all() as any[]

    const itemsStmt = this.db.prepare('SELECT * FROM pesanan_items WHERE pesanan_id = ? ORDER BY id ASC')

    return rows.map((r) => {
      const items = itemsStmt.all(r.id) as any[]
      return this.mapRow(r, items)
    })
  }

  findById(id: number): Pesanan | undefined {
    const r = this.db
      .prepare(`
        SELECT p.*, i.id as invoice_id, i.nomor_invoice
        FROM pesanan p
        LEFT JOIN invoices i ON i.pesanan_id = p.id
        WHERE p.id = ?
      `)
      .get(id) as any

    if (!r) return undefined
    const items = this.db
      .prepare('SELECT * FROM pesanan_items WHERE pesanan_id = ? ORDER BY id ASC')
      .all(id) as any[]

    return this.mapRow(r, items)
  }

  private generateKodePesanan(): string {
    const row = this.db
      .prepare('SELECT MAX(id) as maxId FROM pesanan')
      .get() as { maxId: number | null }
    let nextNum = (row?.maxId || 0) + 1
    let kode = `ORD-${String(nextNum).padStart(4, '0')}`
    while (this.db.prepare('SELECT id FROM pesanan WHERE kode_pesanan = ?').get(kode)) {
      nextNum++
      kode = `ORD-${String(nextNum).padStart(4, '0')}`
    }
    return kode
  }

  create(data: Pesanan): Pesanan {
    if (!data.namaPemesan || !data.namaPemesan.trim()) {
      throw new Error('Nama pemesan wajib diisi')
    }
    if (!data.tanggalPesanan || !data.tanggalKirim) {
      throw new Error('Tanggal pesanan dan tanggal kirim wajib diisi')
    }

    const rawItems =
      Array.isArray(data.items) && data.items.length > 0
        ? data.items
        : [
            {
              resepId: data.resepId,
              namaResep: data.namaResep,
              hargaSatuan: data.hargaSatuan,
              hpp: data.hpp,
              jumlah: data.jumlah,
              subtotal: data.totalHarga,
              subtotalHpp: data.totalHpp
            }
          ]

    const tx = this.db.transaction(() => {
      const getResep = this.db.prepare('SELECT * FROM resep WHERE id = ?')
      const validatedItems: PesananItem[] = []
      let sumSubtotal = 0
      let sumHpp = 0
      let sumJumlah = 0

      for (const item of rawItems) {
        const resep = getResep.get(item.resepId) as any
        if (!resep) {
          throw new Error(`Resep dengan ID ${item.resepId} tidak ditemukan`)
        }
        const jumlah = Math.max(1, Math.floor(Number(item.jumlah) || 1))
        const defaultHarga = Number(resep.hargaJual) || 0
        const hargaSatuan =
          item.hargaSatuan !== undefined && Number(item.hargaSatuan) >= 0
            ? Number(item.hargaSatuan)
            : defaultHarga
        const hpp =
          Number(resep.hargaPerPorsi) ||
          (Number(resep.porsi) > 0 ? Number(resep.totalHarga) / Number(resep.porsi) : 0)

        const subtotal = hargaSatuan * jumlah
        const subtotalHpp = hpp * jumlah

        sumSubtotal += subtotal
        sumHpp += subtotalHpp
        sumJumlah += jumlah

        validatedItems.push({
          resepId: resep.id,
          namaResep: resep.nama,
          hargaSatuan,
          hpp,
          jumlah,
          subtotal,
          subtotalHpp
        })
      }

      const biayaTambahan = Math.max(0, Number(data.biayaTambahan) || 0)
      const keteranganTambahan =
        biayaTambahan > 0 ? data.keteranganTambahan?.trim() || 'Biaya Kardus / Tambahan' : ''
      const totalHarga = sumSubtotal + biayaTambahan
      const keuntungan = totalHarga - sumHpp
      const kodePesanan = data.kodePesanan || this.generateKodePesanan()

      const firstItem = validatedItems[0]
      const summaryName =
        validatedItems.length > 1
          ? `${firstItem.namaResep} (+${validatedItems.length - 1} lainnya)`
          : firstItem.namaResep

      const info = this.db
        .prepare(`
          INSERT INTO pesanan (
            kode_pesanan, nama_pemesan, no_telp, resep_id, nama_resep, jumlah, harga_satuan,
            biaya_tambahan, keterangan_tambahan, total_harga, hpp, total_hpp, keuntungan,
            tanggal_pesanan, tanggal_kirim, waktu_kirim, status_produksi, status_pengiriman,
            status_pembayaran, catatan
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          kodePesanan,
          data.namaPemesan.trim(),
          data.noTelp?.trim() || '',
          firstItem.resepId,
          summaryName,
          sumJumlah,
          firstItem.hargaSatuan,
          biayaTambahan,
          keteranganTambahan,
          totalHarga,
          firstItem.hpp,
          sumHpp,
          keuntungan,
          data.tanggalPesanan,
          data.tanggalKirim,
          data.waktuKirim || '',
          data.statusProduksi || 'menunggu',
          data.statusPengiriman || 'belum_dikirim',
          data.statusPembayaran || 'belum_lunas',
          data.catatan?.trim() || ''
        )

      const pesananId = info.lastInsertRowid as number
      const insertItem = this.db.prepare(`
        INSERT INTO pesanan_items (pesanan_id, resep_id, nama_resep, harga_satuan, hpp, jumlah, subtotal, subtotal_hpp)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      for (const vi of validatedItems) {
        insertItem.run(
          pesananId,
          vi.resepId,
          vi.namaResep,
          vi.hargaSatuan,
          vi.hpp,
          vi.jumlah,
          vi.subtotal,
          vi.subtotalHpp
        )
      }

      return pesananId
    })

    const newId = tx()
    return this.findById(newId)!
  }

  update(id: number, data: Partial<Pesanan>): Pesanan | undefined {
    const existing = this.findById(id)
    if (!existing) {
      throw new Error('Pesanan tidak ditemukan')
    }

    const isStatusOnly =
      data.items === undefined &&
      data.namaPemesan === undefined &&
      data.biayaTambahan === undefined &&
      data.tanggalPesanan === undefined &&
      data.resepId === undefined

    if (existing.invoiceId && !isStatusOnly) {
      throw new Error('Pesanan yang sudah memiliki invoice tidak dapat diubah detailnya')
    }

    if (isStatusOnly) {
      this.db
        .prepare(`
          UPDATE pesanan
          SET
            status_produksi = COALESCE(?, status_produksi),
            status_pengiriman = COALESCE(?, status_pengiriman),
            status_pembayaran = COALESCE(?, status_pembayaran),
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(
          data.statusProduksi ?? null,
          data.statusPengiriman ?? null,
          data.statusPembayaran ?? null,
          id
        )
      return this.findById(id)
    }

    const tx = this.db.transaction(() => {
      const itemsInput = data.items && data.items.length > 0 ? data.items : existing.items || []
      const getResep = this.db.prepare('SELECT * FROM resep WHERE id = ?')
      const validatedItems: PesananItem[] = []
      let sumSubtotal = 0
      let sumHpp = 0
      let sumJumlah = 0

      for (const item of itemsInput) {
        const resep = getResep.get(item.resepId) as any
        const jumlah = Math.max(1, Math.floor(Number(item.jumlah) || 1))
        const namaResep = resep ? resep.nama : item.namaResep
        const hargaSatuan =
          item.hargaSatuan !== undefined
            ? Number(item.hargaSatuan)
            : resep
              ? Number(resep.hargaJual) || 0
              : 0
        const hpp =
          item.hpp !== undefined
            ? Number(item.hpp)
            : resep
              ? Number(resep.hargaPerPorsi) || 0
              : 0

        const subtotal = hargaSatuan * jumlah
        const subtotalHpp = hpp * jumlah

        sumSubtotal += subtotal
        sumHpp += subtotalHpp
        sumJumlah += jumlah

        validatedItems.push({
          resepId: item.resepId,
          namaResep,
          hargaSatuan,
          hpp,
          jumlah,
          subtotal,
          subtotalHpp
        })
      }

      const biayaTambahan =
        data.biayaTambahan !== undefined
          ? Math.max(0, Number(data.biayaTambahan) || 0)
          : existing.biayaTambahan || 0
      const keteranganTambahan =
        biayaTambahan > 0
          ? data.keteranganTambahan !== undefined
            ? data.keteranganTambahan.trim()
            : existing.keteranganTambahan || 'Biaya Kardus / Tambahan'
          : ''
      const totalHarga = sumSubtotal + biayaTambahan
      const keuntungan = totalHarga - sumHpp

      const firstItem = validatedItems[0]
      const summaryName =
        validatedItems.length > 1
          ? `${firstItem.namaResep} (+${validatedItems.length - 1} lainnya)`
          : firstItem.namaResep

      this.db
        .prepare(`
          UPDATE pesanan
          SET
            nama_pemesan = ?,
            no_telp = ?,
            resep_id = ?,
            nama_resep = ?,
            jumlah = ?,
            harga_satuan = ?,
            biaya_tambahan = ?,
            keterangan_tambahan = ?,
            total_harga = ?,
            hpp = ?,
            total_hpp = ?,
            keuntungan = ?,
            tanggal_pesanan = ?,
            tanggal_kirim = ?,
            waktu_kirim = ?,
            status_produksi = ?,
            status_pengiriman = ?,
            status_pembayaran = ?,
            catatan = ?,
            updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `)
        .run(
          (data.namaPemesan ?? existing.namaPemesan).trim(),
          (data.noTelp ?? existing.noTelp ?? '').trim(),
          firstItem.resepId,
          summaryName,
          sumJumlah,
          firstItem.hargaSatuan,
          biayaTambahan,
          keteranganTambahan,
          totalHarga,
          firstItem.hpp,
          sumHpp,
          keuntungan,
          data.tanggalPesanan ?? existing.tanggalPesanan,
          data.tanggalKirim ?? existing.tanggalKirim,
          data.waktuKirim ?? existing.waktuKirim ?? '',
          data.statusProduksi ?? existing.statusProduksi ?? 'menunggu',
          data.statusPengiriman ?? existing.statusPengiriman ?? 'belum_dikirim',
          data.statusPembayaran ?? existing.statusPembayaran ?? 'belum_lunas',
          (data.catatan ?? existing.catatan ?? '').trim(),
          id
        )

      this.db.prepare('DELETE FROM pesanan_items WHERE pesanan_id = ?').run(id)
      const insertItem = this.db.prepare(`
        INSERT INTO pesanan_items (pesanan_id, resep_id, nama_resep, harga_satuan, hpp, jumlah, subtotal, subtotal_hpp)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      for (const vi of validatedItems) {
        insertItem.run(
          id,
          vi.resepId,
          vi.namaResep,
          vi.hargaSatuan,
          vi.hpp,
          vi.jumlah,
          vi.subtotal,
          vi.subtotalHpp
        )
      }
    })

    tx()
    return this.findById(id)
  }

  delete(id: number) {
    const existing = this.findById(id)
    if (!existing) {
      throw new Error('Pesanan tidak ditemukan')
    }
    if (existing.invoiceId) {
      throw new Error('Pesanan yang sudah memiliki invoice tidak dapat dihapus')
    }
    return this.db.prepare('DELETE FROM pesanan WHERE id = ?').run(id)
  }

  private mapRow(r: any, items: any[]): Pesanan {
    const mappedItems: PesananItem[] =
      items.length > 0
        ? items.map((it) => ({
            id: it.id,
            pesananId: it.pesanan_id,
            resepId: it.resep_id,
            namaResep: it.nama_resep,
            hargaSatuan: Number(it.harga_satuan) || 0,
            hpp: Number(it.hpp) || 0,
            jumlah: Number(it.jumlah) || 1,
            subtotal: Number(it.subtotal) || 0,
            subtotalHpp: Number(it.subtotal_hpp) || 0
          }))
        : [
            {
              pesananId: r.id,
              resepId: r.resep_id,
              namaResep: r.nama_resep,
              hargaSatuan: Number(r.harga_satuan) || 0,
              hpp: Number(r.hpp) || 0,
              jumlah: Number(r.jumlah) || 1,
              subtotal: (Number(r.harga_satuan) || 0) * (Number(r.jumlah) || 1),
              subtotalHpp: Number(r.total_hpp) || 0
            }
          ]

    return {
      id: r.id,
      kodePesanan: r.kode_pesanan || `ORD-${String(r.id).padStart(4, '0')}`,
      namaPemesan: r.nama_pemesan,
      noTelp: r.no_telp || '',
      resepId: r.resep_id,
      namaResep: r.nama_resep,
      jumlah: Number(r.jumlah) || 1,
      hargaSatuan: Number(r.harga_satuan) || 0,
      biayaTambahan: Number(r.biaya_tambahan) || 0,
      keteranganTambahan: r.keterangan_tambahan || '',
      totalHarga: Number(r.total_harga) || 0,
      hpp: Number(r.hpp) || 0,
      totalHpp: Number(r.total_hpp) || 0,
      keuntungan: Number(r.keuntungan) || 0,
      tanggalPesanan: r.tanggal_pesanan,
      tanggalKirim: r.tanggal_kirim,
      waktuKirim: r.waktu_kirim || '',
      statusProduksi: r.status_produksi,
      statusPengiriman: r.status_pengiriman,
      statusPembayaran: r.status_pembayaran,
      catatan: r.catatan || '',
      items: mappedItems,
      invoiceId: r.invoice_id || null,
      nomorInvoice: r.nomor_invoice || null,
      createdAt: r.created_at,
      updatedAt: r.updated_at
    }
  }
}

export default new PesananRepository()
