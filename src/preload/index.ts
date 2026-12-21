import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
const api = {
  auth: {
    login: (username: string, password: string) =>
      ipcRenderer.invoke('auth:login', username, password)
  },
  barang: {
    getAll: () => ipcRenderer.invoke('barang:getAll'),
    create: (data: any) => ipcRenderer.invoke('barang:create', data),
    update: (id: number, data: any) => ipcRenderer.invoke('barang:update', id, data),
    delete: (id: number) => ipcRenderer.invoke('barang:delete', id)
  },
  resep: {
    getAll: () => ipcRenderer.invoke('resep:getAll'),
    create: (data: any) => ipcRenderer.invoke('resep:create', data),
    update: (id: number, data: any) => ipcRenderer.invoke('resep:update', id, data),
    delete: (id: number) => ipcRenderer.invoke('resep:delete', id)
  },
  profil: {
    getByUserId: (userId: number) => ipcRenderer.invoke('profil:getByUserId', userId),
    update: (userId: number, data: any) => ipcRenderer.invoke('profil:update', userId, data)
  },
  penjualan: {
    getAll: () => ipcRenderer.invoke('penjualan:getAll'),
    create: (data: any) => ipcRenderer.invoke('penjualan:create', data)
  },
  pesanan: {
    getAll: () => ipcRenderer.invoke('pesanan:getAll'),
    create: (data: any) => ipcRenderer.invoke('pesanan:create', data),
    update: (id: number, data: any) => ipcRenderer.invoke('pesanan:update', id, data),
    delete: (id: number) => ipcRenderer.invoke('pesanan:delete', id)
  },
  product: {
    getAll: () => ipcRenderer.invoke('product:getAll'),
    create: (data: any) => ipcRenderer.invoke('product:create', data),
    update: (id: number, data: any) => ipcRenderer.invoke('product:update', id, data),
    delete: (id: number) => ipcRenderer.invoke('product:delete', id)
  },
  order: {
    getAll: () => ipcRenderer.invoke('order:getAll'),
    create: (data: any) => ipcRenderer.invoke('order:create', data),
    update: (id: number, data: any) => ipcRenderer.invoke('order:update', id, data),
    delete: (id: number) => ipcRenderer.invoke('order:delete', id)
  },
  invoice: {
    getAll: () => ipcRenderer.invoke('invoice:getAll'),
    generate: (orderId: number, tanggalInvoice?: string) =>
      ipcRenderer.invoke('invoice:generate', orderId, tanggalInvoice),
    print: (invoiceId: number) => ipcRenderer.invoke('invoice:print', invoiceId),
    downloadPdf: (invoiceId: number) => ipcRenderer.invoke('invoice:downloadPdf', invoiceId)
  },
  database: {
    restore: (backup: any) => ipcRenderer.invoke('database:restore', backup)
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore
  window.electron = electronAPI
  // @ts-ignore
  window.api = api
}