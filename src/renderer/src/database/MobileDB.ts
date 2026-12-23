import { Capacitor } from '@capacitor/core';
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import bcrypt from 'bcryptjs';

const sqlite = new SQLiteConnection(CapacitorSQLite);
let db: SQLiteDBConnection | null = null;

const runSeeder = async (database: SQLiteDBConnection) => {
  const result = await database.query('SELECT COUNT(*) AS total FROM users');
  const count = result.values && result.values.length > 0 ? (result.values[0].total ?? result.values[0]['COUNT(*)']) : 0;
  
  if (count > 0) return;

  const adminPassword = bcrypt.hashSync('admin123', 10);
  const userPassword = bcrypt.hashSync('user123', 10);

  await database.run(`
    INSERT INTO users (nama, username, password, role)
    VALUES (?, ?, ?, ?)
  `, ['Administrator', 'admin', adminPassword, 'admin']);

  await database.run(`
    INSERT INTO users (nama, username, password, role)
    VALUES (?, ?, ?, ?)
  `, ['User', 'user', userPassword, 'user']);

  console.log('Mobile DB Seeder selesai');
};

export const initMobileDB = async () => {
  if (Capacitor.getPlatform() === 'web') {
    // Untuk testing di browser (membutuhkan jeep-sqlite di index.html)
    const customElements = window.customElements;
    if (!customElements.get('jeep-sqlite')) {
      const jeepSqlite = document.createElement('script');
      jeepSqlite.type = 'module';
      jeepSqlite.src = 'https://unpkg.com/jeep-sqlite@latest/dist/jeep-sqlite/jeep-sqlite.esm.js';
      document.body.appendChild(jeepSqlite);
      await customElements.whenDefined('jeep-sqlite');
      const jeepEl = document.createElement('jeep-sqlite');
      document.body.appendChild(jeepEl);
      await sqlite.initWebStore();
    }
  }

  try {
    const isConn = await sqlite.checkConnectionsConsistency();
    if (isConn.result && await sqlite.isConnection('resep_db', false)) {
      db = await sqlite.retrieveConnection('resep_db', false);
    } else {
      db = await sqlite.createConnection('resep_db', false, 'no-encryption', 1, false);
    }
    await db.open();

    // Jalankan migrasi jika diperlukan di mobile
    await runMigrations(db);
    await runSeeder(db);
    
    return db;
  } catch (error) {
    console.error('Mobile DB Init Error:', error);
    throw error;
  }
};

const runMigrations = async (database: SQLiteDBConnection) => {
  const query = `
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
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
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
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
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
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
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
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
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE RESTRICT
    );
  `;
  await database.execute(query);

  // Ensure invoices table references pesanan(id)
  try {
    const invInfo = await database.query("PRAGMA table_info(invoices)");
    const cols = (invInfo.values as any[]) || [];
    if (cols.length > 0 && !cols.some((c: any) => c.name === 'pesanan_id')) {
      await database.execute("DROP TABLE IF EXISTS invoices");
    }
  } catch (e) {}

  await database.execute(`
    CREATE TABLE IF NOT EXISTS invoices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nomor_invoice TEXT UNIQUE NOT NULL,
      pesanan_id INTEGER UNIQUE NOT NULL,
      tanggal_invoice TEXT NOT NULL,
      total REAL NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(pesanan_id) REFERENCES pesanan(id) ON DELETE RESTRICT
    );
  `);

  // Run ALTER TABLE for existing mobile databases
  try { await database.execute("ALTER TABLE barang ADD COLUMN jenis TEXT DEFAULT 'bahan'") } catch(e){}
  try { await database.execute("ALTER TABLE resep ADD COLUMN overhead REAL DEFAULT 0") } catch(e){}
  try { await database.execute("ALTER TABLE resep ADD COLUMN penyusutan REAL DEFAULT 0") } catch(e){}
  try { await database.execute("ALTER TABLE resep ADD COLUMN hargaJual REAL DEFAULT 0") } catch(e){}
  try { await database.execute("ALTER TABLE resep ADD COLUMN keuntungan REAL DEFAULT 0") } catch(e){}
  try { await database.execute("ALTER TABLE resep ADD COLUMN hpp REAL DEFAULT 0") } catch(e){}
  try { await database.execute("ALTER TABLE bahan_resep ADD COLUMN jenis TEXT DEFAULT 'bahan'") } catch(e){}
  try { await database.execute("ALTER TABLE pesanan ADD COLUMN kode_pesanan TEXT") } catch(e){}
  try { await database.execute("ALTER TABLE pesanan ADD COLUMN biaya_tambahan REAL DEFAULT 0") } catch(e){}
  try { await database.execute("ALTER TABLE pesanan ADD COLUMN keterangan_tambahan TEXT DEFAULT ''") } catch(e){}
  try { await database.execute("ALTER TABLE profil ADD COLUMN nama_bank TEXT DEFAULT ''") } catch(e){}
  try { await database.execute("ALTER TABLE profil ADD COLUMN nomor_rekening TEXT DEFAULT ''") } catch(e){}
  try { await database.execute("ALTER TABLE profil ADD COLUMN atas_nama TEXT DEFAULT ''") } catch(e){}
  try { await database.execute("ALTER TABLE profil ADD COLUMN foto_qris TEXT DEFAULT ''") } catch(e){}
};

export const getDB = () => {
  if (!db) throw new Error('Database not initialized');
  return db;
};
