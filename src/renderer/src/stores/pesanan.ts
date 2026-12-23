import { defineStore } from 'pinia'
import { getDB } from '../database/MobileDB'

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

interface PesananState {
  items: Pesanan[]
  loading: boolean
  error: string | null
}

const getApi = () => {
  const api = window as any
  return api.api
}

export const usePesananStore = defineStore('pesanan', {
  state: (): PesananState => ({
    items: [],
    loading: false,
    error: null
  }),

  getters: {
    pesananHMinus1: (state) => {
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      const tomorrowStr = tomorrow.toISOString().split('T')[0]

      return state.items.filter(
        (p) => p.tanggalKirim === tomorrowStr && p.statusProduksi !== 'selesai'
      )
    },

    pesananHariIni: (state) => {
      const todayStr = new Date().toISOString().split('T')[0]
      return state.items.filter(
        (p) =>
          p.tanggalKirim === todayStr &&
          (p.statusProduksi !== 'selesai' || p.statusPengiriman === 'belum_dikirim')
      )
    },

    pesananOverdue: (state) => {
      const todayStr = new Date().toISOString().split('T')[0]
      return state.items.filter(
        (p) =>
          p.tanggalKirim < todayStr &&
          (p.statusProduksi !== 'selesai' || p.statusPengiriman === 'belum_dikirim')
      )
    },

    pesananPerluPerhatianCount(): number {
      return this.pesananOverdue.length + this.pesananHariIni.length + this.pesananHMinus1.length
    },

    pesananWithoutInvoice: (state) => state.items.filter((p) => !p.invoiceId),

    totalPendapatanPesanan: (state) => {
      return state.items.reduce((sum, p) => sum + p.totalHarga, 0)
    },

    totalKeuntunganPesanan: (state) => {
      return state.items.reduce((sum, p) => sum + p.keuntungan, 0)
    },

    totalPendapatanLunas: (state) => {
      return state.items
        .filter((p) => p.statusPembayaran === 'lunas')
        .reduce((sum, p) => sum + p.totalHarga, 0)
    },

    totalBelumLunas: (state) => {
      return state.items
        .filter((p) => p.statusPembayaran !== 'lunas')
        .reduce((sum, p) => sum + p.totalHarga, 0)
    }
  },

  actions: {
    async fetchPesanan() {
      this.loading = true
      this.error = null
      try {
        const api = getApi()
        if (api?.pesanan?.getAll) {
          const res = await api.pesanan.getAll()
          if (res.success) this.items = res.data
          else throw new Error(res.message)
        } else {
          const db = getDB()
          const res = await db.query(`
            SELECT p.*, i.id as invoice_id, i.nomor_invoice
            FROM pesanan p
            LEFT JOIN invoices i ON i.pesanan_id = p.id
            ORDER BY p.tanggal_kirim ASC, p.waktu_kirim ASC, p.id DESC
          `)
          const rows = (res.values as any[]) || []
          const loaded: Pesanan[] = []

          for (const r of rows) {
            const itemsRes = await db.query(
              'SELECT * FROM pesanan_items WHERE pesanan_id = ? ORDER BY id ASC',
              [r.id]
            )
            const rawItems = (itemsRes.values as any[]) || []
            const mappedItems: PesananItem[] =
              rawItems.length > 0
                ? rawItems.map((it) => ({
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

            loaded.push({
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
            })
          }
          this.items = loaded
        }
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Error fetching pesanan'
      } finally {
        this.loading = false
      }
    },

    async addPesanan(pesanan: Pesanan) {
      try {
        const api = getApi()
        let newPesanan: Pesanan

        if (api?.pesanan?.create) {
          const res = await api.pesanan.create(pesanan)
          if (!res.success) throw new Error(res.message)
          newPesanan = res.data
        } else {
          const db = getDB()
          const rawItems =
            Array.isArray(pesanan.items) && pesanan.items.length > 0
              ? pesanan.items
              : [
                  {
                    resepId: pesanan.resepId,
                    namaResep: pesanan.namaResep,
                    hargaSatuan: pesanan.hargaSatuan,
                    hpp: pesanan.hpp,
                    jumlah: pesanan.jumlah,
                    subtotal: pesanan.totalHarga,
                    subtotalHpp: pesanan.totalHpp
                  }
                ]

          const validatedItems: PesananItem[] = []
          let sumSubtotal = 0
          let sumHpp = 0
          let sumJumlah = 0

          for (const it of rawItems) {
            const rRes = await db.query('SELECT * FROM resep WHERE id = ?', [it.resepId])
            const resep = rRes.values?.[0]
            if (!resep) throw new Error('Resep tidak ditemukan')

            const jumlah = Math.max(1, Math.floor(Number(it.jumlah) || 1))
            const hargaSatuan =
              it.hargaSatuan !== undefined && Number(it.hargaSatuan) >= 0
                ? Number(it.hargaSatuan)
                : Number(resep.hargaJual) || 0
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

          const maxRes = await db.query('SELECT MAX(id) as maxId FROM pesanan')
          const nextNum = ((maxRes.values?.[0]?.maxId as number) || 0) + 1
          const kodePesanan = `ORD-${String(nextNum).padStart(4, '0')}`
          const biayaTambahan = Math.max(0, Number(pesanan.biayaTambahan) || 0)
          const keteranganTambahan =
            biayaTambahan > 0
              ? pesanan.keteranganTambahan?.trim() || 'Biaya Kardus / Tambahan'
              : ''
          const totalHarga = sumSubtotal + biayaTambahan
          const keuntungan = totalHarga - sumHpp
          const first = validatedItems[0]
          const summaryName =
            validatedItems.length > 1
              ? `${first.namaResep} (+${validatedItems.length - 1} lainnya)`
              : first.namaResep

          const res = await db.run(
            `
            INSERT INTO pesanan (
              kode_pesanan, nama_pemesan, no_telp, resep_id, nama_resep, jumlah, harga_satuan,
              biaya_tambahan, keterangan_tambahan, total_harga, hpp, total_hpp, keuntungan,
              tanggal_pesanan, tanggal_kirim, waktu_kirim, status_produksi, status_pengiriman,
              status_pembayaran, catatan
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
            [
              kodePesanan,
              pesanan.namaPemesan.trim(),
              pesanan.noTelp?.trim() || '',
              first.resepId,
              summaryName,
              sumJumlah,
              first.hargaSatuan,
              biayaTambahan,
              keteranganTambahan,
              totalHarga,
              first.hpp,
              sumHpp,
              keuntungan,
              pesanan.tanggalPesanan,
              pesanan.tanggalKirim,
              pesanan.waktuKirim || '',
              pesanan.statusProduksi || 'menunggu',
              pesanan.statusPengiriman || 'belum_dikirim',
              pesanan.statusPembayaran || 'belum_lunas',
              pesanan.catatan?.trim() || ''
            ]
          )
          const pesananId = res.changes?.lastId as number

          for (const vi of validatedItems) {
            await db.run(
              `INSERT INTO pesanan_items (pesanan_id, resep_id, nama_resep, harga_satuan, hpp, jumlah, subtotal, subtotal_hpp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                pesananId,
                vi.resepId,
                vi.namaResep,
                vi.hargaSatuan,
                vi.hpp,
                vi.jumlah,
                vi.subtotal,
                vi.subtotalHpp
              ]
            )
          }

          await this.fetchPesanan()
          return this.items.find((p) => p.id === pesananId)!
        }

        this.items.push(newPesanan)
        this.items.sort((a, b) => a.tanggalKirim.localeCompare(b.tanggalKirim))
        return newPesanan
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Error adding pesanan'
        throw err
      }
    },

    async updatePesanan(id: number, pesanan: Partial<Pesanan>) {
      try {
        const api = getApi()
        let updatedPesanan: Pesanan

        if (api?.pesanan?.update) {
          const res = await api.pesanan.update(id, pesanan)
          if (!res.success) throw new Error(res.message)
          updatedPesanan = res.data
        } else {
          const db = getDB()
          const existing = this.items.find((p) => p.id === id)
          if (!existing) throw new Error('Pesanan tidak ditemukan')

          const isStatusOnly =
            pesanan.items === undefined &&
            pesanan.namaPemesan === undefined &&
            pesanan.biayaTambahan === undefined &&
            pesanan.tanggalPesanan === undefined &&
            pesanan.resepId === undefined

          if (existing.invoiceId && !isStatusOnly) {
            throw new Error('Pesanan yang sudah memiliki invoice tidak dapat diubah detailnya')
          }

          if (isStatusOnly) {
            await db.run(
              `UPDATE pesanan SET status_produksi = COALESCE(?, status_produksi), status_pengiriman = COALESCE(?, status_pengiriman), status_pembayaran = COALESCE(?, status_pembayaran), updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
              [
                pesanan.statusProduksi ?? null,
                pesanan.statusPengiriman ?? null,
                pesanan.statusPembayaran ?? null,
                id
              ]
            )
            await this.fetchPesanan()
            return this.items.find((p) => p.id === id)!
          }

          const itemsInput =
            pesanan.items && pesanan.items.length > 0 ? pesanan.items : existing.items || []
          const validatedItems: PesananItem[] = []
          let sumSubtotal = 0
          let sumHpp = 0
          let sumJumlah = 0

          for (const it of itemsInput) {
            const rRes = await db.query('SELECT * FROM resep WHERE id = ?', [it.resepId])
            const resep = rRes.values?.[0]
            const jumlah = Math.max(1, Math.floor(Number(it.jumlah) || 1))
            const namaResep = resep ? resep.nama : it.namaResep
            const hargaSatuan =
              it.hargaSatuan !== undefined
                ? Number(it.hargaSatuan)
                : resep
                  ? Number(resep.hargaJual) || 0
                  : 0
            const hpp =
              it.hpp !== undefined
                ? Number(it.hpp)
                : resep
                  ? Number(resep.hargaPerPorsi) || 0
                  : 0
            const subtotal = hargaSatuan * jumlah
            const subtotalHpp = hpp * jumlah
            sumSubtotal += subtotal
            sumHpp += subtotalHpp
            sumJumlah += jumlah

            validatedItems.push({
              resepId: it.resepId,
              namaResep,
              hargaSatuan,
              hpp,
              jumlah,
              subtotal,
              subtotalHpp
            })
          }

          const biayaTambahan =
            pesanan.biayaTambahan !== undefined
              ? Math.max(0, Number(pesanan.biayaTambahan) || 0)
              : existing.biayaTambahan || 0
          const keteranganTambahan =
            biayaTambahan > 0
              ? pesanan.keteranganTambahan !== undefined
                ? pesanan.keteranganTambahan.trim()
                : existing.keteranganTambahan || 'Biaya Kardus / Tambahan'
              : ''
          const totalHarga = sumSubtotal + biayaTambahan
          const keuntungan = totalHarga - sumHpp
          const first = validatedItems[0]
          const summaryName =
            validatedItems.length > 1
              ? `${first.namaResep} (+${validatedItems.length - 1} lainnya)`
              : first.namaResep

          await db.run(
            `
            UPDATE pesanan
            SET
              nama_pemesan = ?, no_telp = ?, resep_id = ?, nama_resep = ?, jumlah = ?,
              harga_satuan = ?, biaya_tambahan = ?, keterangan_tambahan = ?, total_harga = ?,
              hpp = ?, total_hpp = ?, keuntungan = ?, tanggal_pesanan = ?, tanggal_kirim = ?,
              waktu_kirim = ?, status_produksi = ?, status_pengiriman = ?, status_pembayaran = ?,
              catatan = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `,
            [
              (pesanan.namaPemesan ?? existing.namaPemesan).trim(),
              (pesanan.noTelp ?? existing.noTelp ?? '').trim(),
              first.resepId,
              summaryName,
              sumJumlah,
              first.hargaSatuan,
              biayaTambahan,
              keteranganTambahan,
              totalHarga,
              first.hpp,
              sumHpp,
              keuntungan,
              pesanan.tanggalPesanan ?? existing.tanggalPesanan,
              pesanan.tanggalKirim ?? existing.tanggalKirim,
              pesanan.waktuKirim ?? existing.waktuKirim ?? '',
              pesanan.statusProduksi ?? existing.statusProduksi ?? 'menunggu',
              pesanan.statusPengiriman ?? existing.statusPengiriman ?? 'belum_dikirim',
              pesanan.statusPembayaran ?? existing.statusPembayaran ?? 'belum_lunas',
              (pesanan.catatan ?? existing.catatan ?? '').trim(),
              id
            ]
          )

          await db.run('DELETE FROM pesanan_items WHERE pesanan_id = ?', [id])
          for (const vi of validatedItems) {
            await db.run(
              `INSERT INTO pesanan_items (pesanan_id, resep_id, nama_resep, harga_satuan, hpp, jumlah, subtotal, subtotal_hpp) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                id,
                vi.resepId,
                vi.namaResep,
                vi.hargaSatuan,
                vi.hpp,
                vi.jumlah,
                vi.subtotal,
                vi.subtotalHpp
              ]
            )
          }

          await this.fetchPesanan()
          return this.items.find((p) => p.id === id)!
        }

        const index = this.items.findIndex((p) => p.id === id)
        if (index !== -1) {
          this.items[index] = updatedPesanan
          this.items.sort((a, b) => a.tanggalKirim.localeCompare(b.tanggalKirim))
        }
        return updatedPesanan
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Error updating pesanan'
        throw err
      }
    },

    async deletePesanan(id: number) {
      try {
        const api = getApi()
        if (api?.pesanan?.delete) {
          const res = await api.pesanan.delete(id)
          if (!res.success) throw new Error(res.message)
        } else {
          const db = getDB()
          const invCheck = await db.query('SELECT id FROM invoices WHERE pesanan_id = ?', [id])
          if (invCheck.values && invCheck.values.length > 0) {
            throw new Error('Pesanan yang sudah memiliki invoice tidak dapat dihapus')
          }
          await db.run('DELETE FROM pesanan WHERE id = ?', [id])
        }

        const index = this.items.findIndex((p) => p.id === id)
        if (index !== -1) this.items.splice(index, 1)
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Error deleting pesanan'
        throw err
      }
    }
  }
})
