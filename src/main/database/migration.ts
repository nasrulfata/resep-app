import { getDatabase } from './database'

export function runMigration() {
  const db = getDatabase()

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL,
      is_active INTEGER DEFAULT 1,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS profil (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      nama TEXT,
      email TEXT,
      noTelp TEXT,
      alamat TEXT,
      kota TEXT,
      provinsi TEXT,
      kodePos TEXT,
      perusahaan TEXT,
      jabatan TEXT,
      fotoProfil TEXT,
      nama_bank TEXT DEFAULT '',
      nomor_rekening TEXT DEFAULT '',
      atas_nama TEXT DEFAULT '',
      foto_qris TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS barang (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      harga REAL DEFAULT 0,
      stok REAL DEFAULT 0,
      satuan TEXT,
      deskripsi TEXT,
      jenis TEXT DEFAULT 'bahan',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS resep (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      deskripsi TEXT,
      porsi INTEGER DEFAULT 1,
      waktuBuat INTEGER DEFAULT 0,
      totalHarga REAL DEFAULT 0,
      hargaPerPorsi REAL DEFAULT 0,
      overhead REAL DEFAULT 0,
      penyusutan REAL DEFAULT 0,
      hargaJual REAL DEFAULT 0,
      keuntungan REAL DEFAULT 0,
      hpp REAL DEFAULT 0,
      catatan TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS bahan_resep (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resep_id INTEGER NOT NULL,
      barang_id INTEGER NOT NULL,
      namaBarang TEXT NOT NULL,
      jumlah REAL DEFAULT 0,
      satuan TEXT,
      hargaSatuan REAL DEFAULT 0,
      subtotal REAL DEFAULT 0,
      jenis TEXT DEFAULT 'bahan',
      FOREIGN KEY(resep_id) REFERENCES resep(id) ON DELETE CASCADE,
      FOREIGN KEY(barang_id) REFERENCES barang(id)
    );

    CREATE TABLE IF NOT EXISTS penjualan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      resep_id INTEGER NOT NULL,
      nama_resep TEXT NOT NULL,
      jumlah INTEGER NOT NULL DEFAULT 1,
      harga_jual REAL NOT NULL,
      total_harga REAL NOT NULL,
      hpp REAL NOT NULL,
      total_hpp REAL NOT NULL,
      keuntungan REAL NOT NULL,
      tanggal TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(resep_id) REFERENCES resep(id)
    );

    CREATE TABLE IF NOT EXISTS pesanan (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kode_pesanan TEXT,
      nama_pemesan TEXT NOT NULL,
      no_telp TEXT,
      resep_id INTEGER NOT NULL,
      nama_resep TEXT NOT NULL,
      jumlah INTEGER NOT NULL DEFAULT 1,
      harga_satuan REAL NOT NULL,
      biaya_tambahan REAL NOT NULL DEFAULT 0,
      keterangan_tambahan TEXT DEFAULT '',
      total_harga REAL NOT NULL,
      hpp REAL NOT NULL,
      total_hpp REAL NOT NULL,
      keuntungan REAL NOT NULL,
      tanggal_pesanan TEXT NOT NULL,
      tanggal_kirim TEXT NOT NULL,
      waktu_kirim TEXT,
      status_produksi TEXT DEFAULT 'menunggu',
      status_pengiriman TEXT DEFAULT 'belum_dikirim',
      status_pembayaran TEXT DEFAULT 'belum_lunas',
      catatan TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(resep_id) REFERENCES resep(id)
    );

    CREATE TABLE IF NOT EXISTS pesanan_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pesanan_id INTEGER NOT NULL,
      resep_id INTEGER NOT NULL,
      nama_resep TEXT NOT NULL,
      harga_satuan REAL NOT NULL DEFAULT 0,
      hpp REAL NOT NULL DEFAULT 0,
      jumlah INTEGER NOT NULL DEFAULT 1,
      subtotal REAL NOT NULL DEFAULT 0,
      subtotal_hpp REAL NOT NULL DEFAULT 0,
      FOREIGN KEY(pesanan_id) REFERENCES pesanan(id) ON DELETE CASCADE,
      FOREIGN KEY(resep_id) REFERENCES resep(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama_produk TEXT NOT NULL,
      deskripsi TEXT,
      harga REAL NOT NULL DEFAULT 0,
      satuan TEXT NOT NULL DEFAULT 'pcs',
      status TEXT NOT NULL DEFAULT 'aktif',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      kode_pesanan TEXT UNIQUE NOT NULL,
      nama_pemesan TEXT NOT NULL,
      tanggal_pesanan TEXT NOT NULL,
      catatan TEXT,
      biaya_tambahan REAL NOT NULL DEFAULT 0,
      keterangan_tambahan TEXT DEFAULT '',
      total REAL NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      nama_produk TEXT NOT NULL,
      harga REAL NOT NULL DEFAULT 0,
      jumlah INTEGER NOT NULL DEFAULT 1,
      subtotal REAL NOT NULL DEFAULT 0,
      FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE,
      FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nomor_invoice TEXT UNIQUE NOT NULL,
      order_id INTEGER UNIQUE NOT NULL,
      tanggal_invoice TEXT NOT NULL,
      total REAL NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE RESTRICT
    );
  `)

  // Migrate invoices table to link to pesanan(id) if needed
  const invCols = db.prepare("PRAGMA table_info(invoices)").all() as { name: string }[]
  if (invCols.length > 0 && !invCols.some((c) => c.name === 'pesanan_id')) {
    db.exec('DROP TABLE IF EXISTS invoices')
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nomor_invoice TEXT UNIQUE NOT NULL,
      pesanan_id INTEGER UNIQUE NOT NULL,
      tanggal_invoice TEXT NOT NULL,
      total REAL NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(pesanan_id) REFERENCES pesanan(id) ON DELETE RESTRICT
    );
  `)

  // Run ALTER TABLE for existing databases
  try { db.exec("ALTER TABLE barang ADD COLUMN jenis TEXT DEFAULT 'bahan'") } catch(e){}
  try { db.exec("ALTER TABLE resep ADD COLUMN overhead REAL DEFAULT 0") } catch(e){}
  try { db.exec("ALTER TABLE resep ADD COLUMN penyusutan REAL DEFAULT 0") } catch(e){}
  try { db.exec("ALTER TABLE resep ADD COLUMN hargaJual REAL DEFAULT 0") } catch(e){}
  try { db.exec("ALTER TABLE resep ADD COLUMN keuntungan REAL DEFAULT 0") } catch(e){}
  try { db.exec("ALTER TABLE resep ADD COLUMN hpp REAL DEFAULT 0") } catch(e){}
  try { db.exec("ALTER TABLE bahan_resep ADD COLUMN jenis TEXT DEFAULT 'bahan'") } catch(e){}
  try { db.exec("ALTER TABLE pesanan ADD COLUMN kode_pesanan TEXT") } catch(e){}
  try { db.exec("ALTER TABLE pesanan ADD COLUMN biaya_tambahan REAL DEFAULT 0") } catch(e){}
  try { db.exec("ALTER TABLE pesanan ADD COLUMN keterangan_tambahan TEXT DEFAULT ''") } catch(e){}
  try { db.exec("ALTER TABLE profil ADD COLUMN nama_bank TEXT DEFAULT ''") } catch(e){}
  try { db.exec("ALTER TABLE profil ADD COLUMN nomor_rekening TEXT DEFAULT ''") } catch(e){}
  try { db.exec("ALTER TABLE profil ADD COLUMN atas_nama TEXT DEFAULT ''") } catch(e){}
  try { db.exec("ALTER TABLE profil ADD COLUMN foto_qris TEXT DEFAULT ''") } catch(e){}

  console.log('Migration selesai')
}