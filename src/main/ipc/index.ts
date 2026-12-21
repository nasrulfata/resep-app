import { registerAuthIPC } from './auth'
import { registerBarangIPC } from './barang'
import { registerResepIPC } from './resep'
import { registerProfilIPC } from './profil'
import { registerPenjualanIPC } from './penjualan'
import { registerPesananIPC } from './pesanan'
import { registerProductIPC } from './product'
import { registerOrderIPC } from './order'
import { registerInvoiceIPC } from './invoice'
import { registerDatabaseIPC } from './database'

export function registerIPC() {
  registerAuthIPC()
  registerBarangIPC()
  registerResepIPC()
  registerProfilIPC()
  registerPenjualanIPC()
  registerPesananIPC()
  registerProductIPC()
  registerOrderIPC()
  registerInvoiceIPC()
  registerDatabaseIPC()
}