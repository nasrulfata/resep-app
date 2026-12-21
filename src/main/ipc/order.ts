import { ipcMain } from 'electron'
import OrderRepository, { Order } from '../database/repositories/OrderRepository'

export function registerOrderIPC() {
  ipcMain.handle('order:getAll', () => {
    try {
      const data = OrderRepository.getAll()
      return { success: true, data }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })

  ipcMain.handle('order:create', (_, data: Omit<Order, 'id' | 'kode_pesanan' | 'total'>) => {
    try {
      const result = OrderRepository.create(data)
      return { success: true, data: result }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })

  ipcMain.handle('order:update', (_, id: number, data: Partial<Order>) => {
    try {
      const result = OrderRepository.update(id, data)
      return { success: true, data: result }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })

  ipcMain.handle('order:delete', (_, id: number) => {
    try {
      OrderRepository.delete(id)
      return { success: true }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })
}
