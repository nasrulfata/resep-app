import { ipcMain } from 'electron'
import PesananRepository, { Pesanan } from '../database/repositories/PesananRepository'

export function registerPesananIPC() {
  ipcMain.handle('pesanan:getAll', () => {
    try {
      const data = PesananRepository.getAll()
      return { success: true, data }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })

  ipcMain.handle('pesanan:create', (_, data: Pesanan) => {
    try {
      const result = PesananRepository.create(data)
      return { success: true, data: result }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })

  ipcMain.handle('pesanan:update', (_, id: number, data: Partial<Pesanan>) => {
    try {
      const result = PesananRepository.update(id, data)
      return { success: true, data: result }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })

  ipcMain.handle('pesanan:delete', (_, id: number) => {
    try {
      PesananRepository.delete(id)
      return { success: true }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })
}
