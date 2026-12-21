import { ipcMain } from 'electron'
import ProductRepository, { Product } from '../database/repositories/ProductRepository'

export function registerProductIPC() {
  ipcMain.handle('product:getAll', () => {
    try {
      const data = ProductRepository.getAll()
      return { success: true, data }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })

  ipcMain.handle('product:create', (_, data: Product) => {
    try {
      const result = ProductRepository.create(data)
      return { success: true, data: result }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })

  ipcMain.handle('product:update', (_, id: number, data: Partial<Product>) => {
    try {
      const result = ProductRepository.update(id, data)
      return { success: true, data: result }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })

  ipcMain.handle('product:delete', (_, id: number) => {
    try {
      ProductRepository.delete(id)
      return { success: true }
    } catch (e: any) {
      return { success: false, message: e.message }
    }
  })
}
