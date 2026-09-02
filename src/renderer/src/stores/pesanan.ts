import { defineStore } from 'pinia'
import { getDB } from '../database/MobileDB'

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
    // Pesanan H-1 (Jatuh tempo besok dan belum selesai)
    pesananHMinus1: (state) => {
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      const tomorrowStr = tomorrow.toISOString().split('T')[0]

      return state.items.filter(p => 
        p.tanggalKirim === tomorrowStr && 
        p.statusProduksi !== 'selesai'
      )
    },

    // Pesanan Hari Ini (Jatuh tempo hari ini dan belum selesai / belum dikirim)
    pesananHariIni: (state) => {
      const todayStr = new Date().toISOString().split('T')[0]
      return state.items.filter(p => 
        p.tanggalKirim === todayStr && 
        (p.statusProduksi !== 'selesai' || p.statusPengiriman === 'belum_dikirim')
      )
    },

    // Pesanan Overdue (Tanggal kirim sudah lewat tapi belum selesai)
    pesananOverdue: (state) => {
      const todayStr = new Date().toISOString().split('T')[0]
      return state.items.filter(p => 
        p.tanggalKirim < todayStr && 
        (p.statusProduksi !== 'selesai' || p.statusPengiriman === 'belum_dikirim')
      )
    },

    // Total Pesanan yang perlu perhatian (Overdue + Hari Ini + H-1)
    pesananPerluPerhatianCount(): number {
      return this.pesananOverdue.length + this.pesananHariIni.length + this.pesananHMinus1.length
    },

    // Total Pendapatan Pesanan
    totalPendapatanPesanan: (state) => {
      return state.items.reduce((sum, p) => sum + p.totalHarga, 0)
    },

    // Total Keuntungan Pesanan
    totalKeuntunganPesanan: (state) => {
      return state.items.reduce((sum, p) => sum + p.keuntungan, 0)
    },

    // Total Pendapatan dari pesanan yang sudah lunas
    totalPendapatanLunas: (state) => {
      return state.items
        .filter(p => p.statusPembayaran === 'lunas')
        .reduce((sum, p) => sum + p.totalHarga, 0)
    },

    // Total Pendapatan yang belum lunas
    totalBelumLunas: (state) => {
      return state.items
        .filter(p => p.statusPembayaran !== 'lunas')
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
          const res = await db.query('SELECT * FROM pesanan ORDER BY tanggal_kirim ASC, waktu_kirim ASC')
          
          this.items = (res.values as any[] || []).map(r => ({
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
          }))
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
          const res = await db.run(`
            INSERT INTO pesanan (
              nama_pemesan, no_telp, resep_id, nama_resep, jumlah, harga_satuan,
              total_harga, hpp, total_hpp, keuntungan, tanggal_pesanan,
              tanggal_kirim, waktu_kirim, status_produksi, status_pengiriman,
              status_pembayaran, catatan
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `, [
            pesanan.namaPemesan,
            pesanan.noTelp || '',
            pesanan.resepId,
            pesanan.namaResep,
            pesanan.jumlah,
            pesanan.hargaSatuan,
            pesanan.totalHarga,
            pesanan.hpp,
            pesanan.totalHpp,
            pesanan.keuntungan,
            pesanan.tanggalPesanan,
            pesanan.tanggalKirim,
            pesanan.waktuKirim || '',
            pesanan.statusProduksi || 'menunggu',
            pesanan.statusPengiriman || 'belum_dikirim',
            pesanan.statusPembayaran || 'belum_lunas',
            pesanan.catatan || ''
          ])
          
          const inserted = await db.query('SELECT * FROM pesanan WHERE id = ?', [res.changes?.lastId])
          const r = inserted.values![0]
          
          newPesanan = {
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
          await db.run(`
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
          `, [
            pesanan.namaPemesan ?? null,
            pesanan.noTelp ?? null,
            pesanan.resepId ?? null,
            pesanan.namaResep ?? null,
            pesanan.jumlah ?? null,
            pesanan.hargaSatuan ?? null,
            pesanan.totalHarga ?? null,
            pesanan.hpp ?? null,
            pesanan.totalHpp ?? null,
            pesanan.keuntungan ?? null,
            pesanan.tanggalPesanan ?? null,
            pesanan.tanggalKirim ?? null,
            pesanan.waktuKirim ?? null,
            pesanan.statusProduksi ?? null,
            pesanan.statusPengiriman ?? null,
            pesanan.statusPembayaran ?? null,
            pesanan.catatan ?? null,
            id
          ])
          
          const updated = await db.query('SELECT * FROM pesanan WHERE id = ?', [id])
          const r = updated.values![0]
          updatedPesanan = {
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
        
        const index = this.items.findIndex(p => p.id === id)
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
          await db.run('DELETE FROM pesanan WHERE id = ?', [id])
        }
        
        const index = this.items.findIndex(p => p.id === id)
        if (index !== -1) this.items.splice(index, 1)
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Error deleting pesanan'
        throw err
      }
    }
  }
})
