import { defineStore } from 'pinia'
import { getDB } from '../database/MobileDB'

export interface Barang {
  id?: number
  nama: string
  harga: number
  satuan: string
  stok: number
  deskripsi?: string
  jenis?: 'bahan' | 'kemasan'
  createdAt?: string
  updatedAt?: string
}

interface BarangState {
  items: Barang[]
  loading: boolean
  error: string | null
}

const getApi = () => {
  const api = window as any
  return api.api
}

export const useBarangStore = defineStore('barang', {
  state: (): BarangState => ({
    items: [],
    loading: false,
    error: null
  }),

  getters: {
    getBarangById: (state) => (id: number) => {
      return state.items.find(b => b.id === id)
    }
  },

  actions: {
    async fetchBarang() {
      this.loading = true
      this.error = null
      try {
        const api = getApi()
        if (api?.barang?.getAll) {
          const res = await api.barang.getAll()
          if (res.success) this.items = res.data
          else throw new Error(res.message)
        } else {
          const db = getDB()
          const res = await db.query('SELECT * FROM barang ORDER BY nama')
          this.items = res.values as Barang[] || []
        }
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Error fetching barang'
      } finally {
        this.loading = false
      }
    },

    async addBarang(barang: Barang) {
      try {
        const api = getApi()
        let newBarang: Barang
        
        if (api?.barang?.create) {
          const res = await api.barang.create(barang)
          if (!res.success) throw new Error(res.message)
          newBarang = res.data
        } else {
          const db = getDB()
          const res = await db.run(`
            INSERT INTO barang (nama, harga, stok, satuan, deskripsi, jenis)
            VALUES (?, ?, ?, ?, ?, ?)
          `, [barang.nama, barang.harga, barang.stok, barang.satuan, barang.deskripsi, barang.jenis || 'bahan'])
          
          const inserted = await db.query('SELECT * FROM barang WHERE id = ?', [res.changes?.lastId])
          newBarang = inserted.values![0] as Barang
        }
        
        this.items.push(newBarang)
        return newBarang
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Error adding barang'
        throw err
      }
    },

    async updateBarang(id: number, barang: Partial<Barang>) {
      try {
        const api = getApi()
        let updatedBarang: Barang
        
        if (api?.barang?.update) {
          const res = await api.barang.update(id, barang)
          if (!res.success) throw new Error(res.message)
          updatedBarang = res.data
        } else {
          const db = getDB()
          
          const oldTotals = new Map<number, number>()
          if (barang.harga !== undefined) {
            const affectedResep = await db.query('SELECT DISTINCT resep_id FROM bahan_resep WHERE barang_id = ?', [id])
            const rows = affectedResep.values as { resep_id: number }[] || []
            for (const row of rows) {
              const bahanListRes = await db.query('SELECT * FROM bahan_resep WHERE resep_id = ?', [row.resep_id])
              const bahanList = bahanListRes.values || []
              const oldTotalBahan = bahanList
                .filter((b: any) => b.jenis !== 'kemasan')
                .reduce((sum: number, b: any) => sum + b.subtotal, 0)
              oldTotals.set(row.resep_id, oldTotalBahan)
            }
          }

          await db.run(`
            UPDATE barang
            SET nama = ?, harga = ?, stok = ?, satuan = ?, deskripsi = ?, jenis = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `, [barang.nama, barang.harga, barang.stok, barang.satuan, barang.deskripsi, barang.jenis || 'bahan', id])
          
          if (barang.harga !== undefined) {
            const newHarga = barang.harga
            await db.run(`
              UPDATE bahan_resep
              SET hargaSatuan = ?, subtotal = jumlah * ?
              WHERE barang_id = ?
            `, [newHarga, newHarga, id])
            
            for (const [resepId, oldTotalBahan] of oldTotals.entries()) {
              const resepRes = await db.query('SELECT * FROM resep WHERE id = ?', [resepId])
              const resep = resepRes.values?.[0]
              if (!resep) continue
              
              const bahanListRes = await db.query('SELECT * FROM bahan_resep WHERE resep_id = ?', [resepId])
              const bahanList = bahanListRes.values || []
              
              const newTotalBahan = bahanList
                .filter((b: any) => b.jenis !== 'kemasan')
                .reduce((sum: number, b: any) => sum + b.subtotal, 0)
                
              const newTotalKemasan = bahanList
                .filter((b: any) => b.jenis === 'kemasan')
                .reduce((sum: number, b: any) => sum + b.subtotal, 0)
                
              const overheadPersen = oldTotalBahan > 0 ? ((resep.overhead || 0) / oldTotalBahan) : 0.20
              const penyusutanPersen = oldTotalBahan > 0 ? ((resep.penyusutan || 0) / oldTotalBahan) : 0.10
              
              const newOverhead = newTotalBahan * overheadPersen
              const newPenyusutan = newTotalBahan * penyusutanPersen
              const newHpp = newTotalBahan + newOverhead + newPenyusutan + newTotalKemasan
              const newHargaPerPorsi = resep.porsi > 0 ? newHpp / resep.porsi : 0
              const newKeuntungan = newHargaPerPorsi > 0 ? (((resep.hargaJual || 0) - newHargaPerPorsi) / newHargaPerPorsi) * 100 : 0
              
              await db.run(`
                UPDATE resep
                SET overhead = ?, penyusutan = ?, hpp = ?, totalHarga = ?, hargaPerPorsi = ?, keuntungan = ?, updated_at = CURRENT_TIMESTAMP
                WHERE id = ?
              `, [newOverhead, newPenyusutan, newHpp, newHpp, newHargaPerPorsi, newKeuntungan, resepId])
            }
          }
          
          const updated = await db.query('SELECT * FROM barang WHERE id = ?', [id])
          updatedBarang = updated.values![0] as Barang
        }
        
        const index = this.items.findIndex(b => b.id === id)
        if (index !== -1) this.items[index] = updatedBarang
        return updatedBarang
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Error updating barang'
        throw err
      }
    },

    async deleteBarang(id: number) {
      try {
        const api = getApi()
        if (api?.barang?.delete) {
          const res = await api.barang.delete(id)
          if (!res.success) throw new Error(res.message)
        } else {
          const db = getDB()
          await db.run('DELETE FROM barang WHERE id = ?', [id])
        }
        
        const index = this.items.findIndex(b => b.id === id)
        if (index !== -1) this.items.splice(index, 1)
      } catch (err) {
        this.error = err instanceof Error ? err.message : 'Error deleting barang'
        throw err
      }
    }
  }
})
