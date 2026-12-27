<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useResepStore } from '../stores/resep'
import { useBarangStore } from '../stores/barang'
import type { Resep, BahanResep } from '../stores/resep'
import PageHeader from '../components/ui/PageHeader.vue'

const router = useRouter()
const route = useRoute()
const resepStore = useResepStore()
const barangStore = useBarangStore()

const isEditMode = computed(() => !!route.params.id)
const recipeId = computed(() => Number(route.params.id))

const form = ref<Resep>({
  nama: '',
  deskripsi: '',
  porsi: 1,
  waktuBuat: 0,
  bahan: [],
  totalHarga: 0,
  hargaPerPorsi: 0,
  overhead: 0,
  penyusutan: 0,
  hargaJual: 0,
  keuntungan: 0,
  hpp: 0,
  catatan: ''
})

const overheadPercent = ref(20)
const penyusutanPercent = ref(10)

const selectedBahanId = ref<number | null>(null)
const bahanJumlah = ref<number | null>(null)

const selectedKemasanId = ref<number | null>(null)
const kemasanJumlah = ref<number | null>(null)

onMounted(async () => {
  await barangStore.fetchBarang()
  if (isEditMode.value) {
    await resepStore.fetchResep()
    const existing = resepStore.getResepById(recipeId.value)
    if (existing) {
      form.value = JSON.parse(JSON.stringify(existing))

      const totalBahanValue = (existing.bahan || [])
        .filter((b) => b.jenis !== 'kemasan')
        .reduce((sum, b) => sum + b.subtotal, 0)

      if (totalBahanValue > 0) {
        overheadPercent.value = existing.overhead
          ? Math.round((existing.overhead / totalBahanValue) * 100)
          : 20
        penyusutanPercent.value = existing.penyusutan
          ? Math.round((existing.penyusutan / totalBahanValue) * 100)
          : 10
      }
    }
  }
})

const bahanSearchQuery = ref('')
const kemasanSearchQuery = ref('')

const bahanOptions = computed(() => {
  const query = bahanSearchQuery.value.toLowerCase()
  return barangStore.items.filter(
    (b) => (!b.jenis || b.jenis === 'bahan') && b.nama.toLowerCase().includes(query)
  )
})

const kemasanOptions = computed(() => {
  const query = kemasanSearchQuery.value.toLowerCase()
  return barangStore.items.filter(
    (b) => b.jenis === 'kemasan' && b.nama.toLowerCase().includes(query)
  )
})

const addBahan = () => {
  if (!selectedBahanId.value || !bahanJumlah.value || bahanJumlah.value <= 0) {
    alert('Pilih bahan baku dan masukkan jumlah')
    return
  }

  const barang = barangStore.getBarangById(selectedBahanId.value)
  if (!barang) return

  const item: BahanResep = {
    barangId: barang.id!,
    namaBarang: barang.nama,
    jumlah: bahanJumlah.value,
    satuan: barang.satuan,
    hargaSatuan: barang.harga,
    subtotal: barang.harga * bahanJumlah.value,
    jenis: 'bahan'
  }

  form.value.bahan.push(item)
  selectedBahanId.value = null
  bahanJumlah.value = null
}

const addKemasan = () => {
  if (!selectedKemasanId.value || !kemasanJumlah.value || kemasanJumlah.value <= 0) {
    alert('Pilih kemasan/packaging dan masukkan jumlah')
    return
  }

  const barang = barangStore.getBarangById(selectedKemasanId.value)
  if (!barang) return

  const item: BahanResep = {
    barangId: barang.id!,
    namaBarang: barang.nama,
    jumlah: kemasanJumlah.value,
    satuan: barang.satuan,
    hargaSatuan: barang.harga,
    subtotal: barang.harga * kemasanJumlah.value,
    jenis: 'kemasan'
  }

  form.value.bahan.push(item)
  selectedKemasanId.value = null
  kemasanJumlah.value = null
}

const removeBahan = (index: number) => {
  form.value.bahan.splice(index, 1)
}

const totalBahan = computed(() =>
  form.value.bahan
    .filter((b) => b.jenis !== 'kemasan')
    .reduce((sum, b) => sum + b.subtotal, 0)
)

const totalKemasan = computed(() =>
  form.value.bahan
    .filter((b) => b.jenis === 'kemasan')
    .reduce((sum, b) => sum + b.subtotal, 0)
)

const overhead = computed(() => (totalBahan.value * overheadPercent.value) / 100)
const penyusutan = computed(() => (totalBahan.value * penyusutanPercent.value) / 100)
const hppTotal = computed(
  () => totalBahan.value + overhead.value + penyusutan.value + totalKemasan.value
)
const hppPerPorsi = computed(() =>
  form.value.porsi > 0 ? hppTotal.value / form.value.porsi : 0
)
const keuntunganPersen = computed(() => {
  if (hppPerPorsi.value <= 0 || !form.value.hargaJual) return 0
  return ((form.value.hargaJual - hppPerPorsi.value) / hppPerPorsi.value) * 100
})
const keuntunganRupiah = computed(() => {
  if (hppPerPorsi.value <= 0 || !form.value.hargaJual) return 0
  return Math.round(form.value.hargaJual - hppPerPorsi.value)
})

const saveResep = async () => {
  if (!form.value.nama || form.value.bahan.length === 0) {
    alert('Nama resep dan minimal 1 item (bahan/kemasan) harus diisi')
    return
  }

  try {
    const resepData: Resep = {
      ...form.value,
      totalHarga: hppTotal.value,
      hargaPerPorsi: hppPerPorsi.value,
      overhead: overhead.value,
      penyusutan: penyusutan.value,
      hpp: hppTotal.value,
      keuntungan: keuntunganPersen.value
    }

    if (isEditMode.value) {
      await resepStore.updateResep(recipeId.value, resepData)
      alert('Resep berhasil diperbarui!')
    } else {
      await resepStore.addResep(resepData)
      alert('Resep berhasil disimpan!')
    }
    router.push('/resep')
  } catch (err) {
    alert('Error: ' + (err instanceof Error ? err.message : 'Unknown error'))
  }
}
</script>

<template>
  <div class="page-stack">
    <PageHeader
      eyebrow="Kalkulator HPP Resep"
      :title="isEditMode ? '✏️ Edit Resep' : '📝 Input Resep Baru'"
      subtitle="Susun bahan baku, kemasan, overhead, dan harga jual per porsi"
      backButton
      @back="$router.back()"
    />

    <!-- Section 1: Informasi Resep -->
    <section class="ui-card ui-card-pad section-card">
      <h2 class="sec-title">1. Informasi Dasar Resep</h2>
      <div class="form-stack">
        <div class="ui-field">
          <label class="ui-label">Nama Resep *</label>
          <input v-model="form.nama" type="text" placeholder="Contoh: Zuppa Soup" class="ui-input" required />
        </div>
        <div class="form-grid-2">
          <div class="ui-field">
            <label class="ui-label">Jumlah Pcs / Cup / Porsi (Output) *</label>
            <input v-model.number="form.porsi" type="number" min="1" class="ui-input" required />
          </div>
          <div class="ui-field">
            <label class="ui-label">Waktu Buat (menit)</label>
            <input v-model.number="form.waktuBuat" type="number" min="0" class="ui-input" />
          </div>
        </div>
        <div class="form-grid-2">
          <div class="ui-field">
            <label class="ui-label">Persentase Overhead (%)</label>
            <input v-model.number="overheadPercent" type="number" min="0" max="100" class="ui-input" />
          </div>
          <div class="ui-field">
            <label class="ui-label">Persentase Penyusutan Alat (%)</label>
            <input v-model.number="penyusutanPercent" type="number" min="0" max="100" class="ui-input" />
          </div>
        </div>
        <div class="ui-field">
          <label class="ui-label">Deskripsi / Langkah Pembuatan</label>
          <textarea v-model="form.deskripsi" placeholder="Deskripsi cara membuat..." rows="3" class="ui-textarea"></textarea>
        </div>
        <div class="ui-field">
          <label class="ui-label">Catatan</label>
          <textarea v-model="form.catatan" placeholder="Catatan tambahan..." rows="2" class="ui-textarea"></textarea>
        </div>
      </div>
    </section>

    <!-- Section 2: Bahan Baku -->
    <section class="ui-card ui-card-pad section-card">
      <h2 class="sec-title">2. Bahan Baku</h2>
      <div class="picker-wrap">
        <input v-model="bahanSearchQuery" type="text" placeholder="🔍 Cari nama bahan..." class="ui-input" />
        <div class="picker-row">
          <select v-model.number="selectedBahanId" class="ui-select picker-select">
            <option :value="null">Pilih Bahan Baku...</option>
            <option v-for="b in bahanOptions" :key="b.id" :value="b.id">
              {{ b.nama }} ({{ b.satuan }}) - Rp {{ b.harga.toLocaleString('id-ID') }}
            </option>
          </select>
          <input v-model.number="bahanJumlah" type="number" min="0" step="0.01" placeholder="Jumlah" class="ui-input picker-qty" />
          <button type="button" class="ui-btn ui-btn-emerald" @click="addBahan">+ Tambah Bahan</button>
        </div>
      </div>

      <div v-if="form.bahan.filter(b => b.jenis !== 'kemasan').length" class="ui-table-wrap" style="margin-top: 1rem;">
        <table class="ui-table">
          <thead>
            <tr>
              <th>Bahan Baku</th>
              <th>Jumlah</th>
              <th class="text-right">Harga Satuan</th>
              <th class="text-right">Subtotal</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(bahan, index) in form.bahan" :key="index">
              <template v-if="bahan.jenis !== 'kemasan'">
                <td class="fw-bold">{{ bahan.namaBarang }}</td>
                <td>{{ bahan.jumlah }} {{ bahan.satuan }}</td>
                <td class="text-right">Rp {{ bahan.hargaSatuan.toLocaleString('id-ID') }}</td>
                <td class="text-right fw-bold">Rp {{ bahan.subtotal.toLocaleString('id-ID') }}</td>
                <td class="text-right">
                  <button type="button" class="ui-btn ui-btn-danger ui-btn-xs" @click="removeBahan(index)">Hapus</button>
                </td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-inline">Belum ada bahan baku ditambahkan</div>
    </section>

    <!-- Section 3: Kemasan -->
    <section class="ui-card ui-card-pad section-card">
      <h2 class="sec-title">3. Kemasan / Packaging</h2>
      <div class="picker-wrap">
        <input v-model="kemasanSearchQuery" type="text" placeholder="🔍 Cari nama kemasan..." class="ui-input" />
        <div class="picker-row">
          <select v-model.number="selectedKemasanId" class="ui-select picker-select">
            <option :value="null">Pilih Kemasan...</option>
            <option v-for="b in kemasanOptions" :key="b.id" :value="b.id">
              {{ b.nama }} ({{ b.satuan }}) - Rp {{ b.harga.toLocaleString('id-ID') }}
            </option>
          </select>
          <input v-model.number="kemasanJumlah" type="number" min="0" step="0.01" placeholder="Jumlah" class="ui-input picker-qty" />
          <button type="button" class="ui-btn ui-btn-primary" @click="addKemasan">+ Tambah Kemasan</button>
        </div>
      </div>

      <div v-if="form.bahan.filter(b => b.jenis === 'kemasan').length" class="ui-table-wrap" style="margin-top: 1rem;">
        <table class="ui-table">
          <thead>
            <tr>
              <th>Kemasan</th>
              <th>Jumlah</th>
              <th class="text-right">Harga Satuan</th>
              <th class="text-right">Subtotal</th>
              <th class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(bahan, index) in form.bahan" :key="index">
              <template v-if="bahan.jenis === 'kemasan'">
                <td class="fw-bold">{{ bahan.namaBarang }}</td>
                <td>{{ bahan.jumlah }} {{ bahan.satuan }}</td>
                <td class="text-right">Rp {{ bahan.hargaSatuan.toLocaleString('id-ID') }}</td>
                <td class="text-right fw-bold">Rp {{ bahan.subtotal.toLocaleString('id-ID') }}</td>
                <td class="text-right">
                  <button type="button" class="ui-btn ui-btn-danger ui-btn-xs" @click="removeBahan(index)">Hapus</button>
                </td>
              </template>
            </tr>
          </tbody>
        </table>
      </div>
      <div v-else class="empty-inline">Belum ada kemasan ditambahkan</div>
    </section>

    <!-- Section 4: Ringkasan Kalkulasi -->
    <section class="ui-card ui-card-pad summary-box">
      <h2 class="sec-title">4. Kalkulasi Harga &amp; HPP</h2>

      <div class="calc-grid">
        <div class="calc-item">
          <span>Total Bahan Baku</span>
          <strong>Rp {{ totalBahan.toLocaleString('id-ID') }}</strong>
        </div>
        <div class="calc-item">
          <span>Overhead ({{ overheadPercent }}%)</span>
          <strong>Rp {{ overhead.toLocaleString('id-ID') }}</strong>
        </div>
        <div class="calc-item">
          <span>Penyusutan Alat ({{ penyusutanPercent }}%)</span>
          <strong>Rp {{ penyusutan.toLocaleString('id-ID') }}</strong>
        </div>
        <div class="calc-item">
          <span>Total Kemasan/Packaging</span>
          <strong>Rp {{ totalKemasan.toLocaleString('id-ID') }}</strong>
        </div>
        <div class="calc-item highlight">
          <span>HPP Total Resep</span>
          <strong>Rp {{ Math.round(hppTotal).toLocaleString('id-ID') }}</strong>
        </div>
        <div class="calc-item highlight">
          <span>HPP per Pcs / Cup / Porsi</span>
          <strong>Rp {{ Math.round(hppPerPorsi).toLocaleString('id-ID') }}</strong>
        </div>
      </div>

      <div class="pricing-row">
        <div class="ui-field pricing-input">
          <label class="ui-label">Harga Jual per Pcs / Cup / Porsi (Rp) *</label>
          <input v-model.number="form.hargaJual" type="number" min="0" placeholder="Masukkan harga jual..." class="ui-input" />
        </div>
        <div class="pricing-result">
          <span class="ui-label">Estimasi Keuntungan</span>
          <span :class="['profit-pill', keuntunganPersen >= 0 ? 'pos' : 'neg']">
            {{ keuntunganPersen >= 0 ? '+' : '' }}{{ keuntunganPersen.toFixed(1) }}% (Rp {{ keuntunganRupiah.toLocaleString('id-ID') }} / pcs)
          </span>
        </div>
      </div>
    </section>

    <div class="form-footer">
      <button type="button" class="ui-btn ui-btn-secondary" @click="$router.back()">Batal</button>
      <button type="button" class="ui-btn ui-btn-primary" @click="saveResep">💾 Simpan Resep</button>
    </div>
  </div>
</template>

<style scoped>
.page-stack {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  width: 100%;
}

.sec-title {
  margin: 0 0 1rem;
  font-size: 1rem;
  font-weight: 800;
  color: var(--brand-navy);
  padding-bottom: 0.5rem;
  border-bottom: 2px solid var(--border-color);
}

.form-stack { display: flex; flex-direction: column; gap: 0.9rem; }
.form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.9rem; }

.picker-wrap { display: flex; flex-direction: column; gap: 0.65rem; }
.picker-row { display: flex; gap: 0.65rem; flex-wrap: wrap; align-items: center; }
.picker-select { flex: 1; min-width: 220px; }
.picker-qty { width: 130px; }

.fw-bold { font-weight: 700; }

.empty-inline {
  margin-top: 0.85rem;
  padding: 1.1rem;
  text-align: center;
  background: var(--bg-subtle);
  border: 1px dashed var(--border-strong);
  border-radius: 10px;
  color: var(--text-muted);
  font-size: 0.86rem;
}

.summary-box {
  border-left: 5px solid var(--brand-navy);
}

.calc-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.75rem;
  margin-bottom: 1.15rem;
}

.calc-item {
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  padding: 0.75rem 0.9rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.86rem;
  color: var(--text-secondary);
}

.calc-item.highlight {
  background: #eff6ff;
  border-color: #bfdbfe;
  color: var(--brand-navy);
}

.pricing-row {
  display: flex;
  gap: 1rem;
  align-items: flex-end;
  flex-wrap: wrap;
  padding-top: 0.9rem;
  border-top: 1px dashed var(--border-strong);
}

.pricing-input { flex: 1; min-width: 220px; }

.pricing-result {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.profit-pill {
  padding: 0.55rem 0.95rem;
  border-radius: 10px;
  font-weight: 800;
  font-size: 0.9rem;
}
.profit-pill.pos { background: #dcfce7; color: #166534; }
.profit-pill.neg { background: #fee2e2; color: #b91c1c; }

.form-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding-bottom: 1rem;
}

@media (max-width: 640px) {
  .form-grid-2 { grid-template-columns: 1fr; }
  .picker-qty { width: 100%; }
}
</style>
