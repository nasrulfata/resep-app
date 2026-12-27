<script setup lang="ts">
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useResepStore } from '../stores/resep'
import { usePenjualanStore } from '../stores/penjualan'
import PageHeader from '../components/ui/PageHeader.vue'
import AppModal from '../components/ui/AppModal.vue'
import EmptyState from '../components/ui/EmptyState.vue'

const router = useRouter()
const route = useRoute()
const resepStore = useResepStore()
const penjualanStore = usePenjualanStore()

const resep = computed(() => {
  const id = Number(route.params.id)
  return resepStore.getResepById(id)
})

const totalBahan = computed(() => {
  if (!resep.value) return 0
  return resep.value.bahan
    .filter((b) => b.jenis !== 'kemasan')
    .reduce((sum, b) => sum + b.subtotal, 0)
})

const totalKemasan = computed(() => {
  if (!resep.value) return 0
  return resep.value.bahan
    .filter((b) => b.jenis === 'kemasan')
    .reduce((sum, b) => sum + b.subtotal, 0)
})

const overhead = computed(() => resep.value?.overhead ?? totalBahan.value * 0.2)
const penyusutan = computed(() => resep.value?.penyusutan ?? totalBahan.value * 0.1)

const goBack = () => {
  router.push('/resep')
}

// Jual Modal Logic
const showJualModal = ref(false)
const jualPorsi = ref(1)

const openJualModal = () => {
  jualPorsi.value = 1
  showJualModal.value = true
}

const closeJualModal = () => {
  showJualModal.value = false
}

const submitPenjualan = async () => {
  if (!resep.value || jualPorsi.value <= 0) return

  try {
    const hpp = resep.value.hargaPerPorsi || 0
    const hargaJual = resep.value.hargaJual || 0
    const totalHarga = hargaJual * jualPorsi.value
    const totalHpp = hpp * jualPorsi.value
    const keuntungan = totalHarga - totalHpp

    await penjualanStore.addPenjualan({
      resepId: resep.value.id!,
      namaResep: resep.value.nama,
      jumlah: jualPorsi.value,
      hargaJual,
      totalHarga,
      hpp,
      totalHpp,
      keuntungan
    })

    alert(`Berhasil mencatat penjualan ${jualPorsi.value} porsi!`)
    closeJualModal()
  } catch (err) {
    alert('Gagal mencatat penjualan: ' + (err instanceof Error ? err.message : 'Unknown error'))
  }
}
</script>

<template>
  <div class="page-stack">
    <template v-if="resep">
      <PageHeader
        eyebrow="Detail Resep &amp; HPP"
        :title="resep.nama"
        :subtitle="`Output: ${resep.porsi} pcs/cup • Waktu buat: ${resep.waktuBuat} menit`"
        backButton
        @back="goBack"
      >
        <template #actions>
          <router-link :to="`/resep/${resep.id}/edit`" class="ui-btn ui-btn-outline">✏️ Edit Resep</router-link>
          <button class="ui-btn ui-btn-emerald" @click="openJualModal">💰 Catat Penjualan</button>
        </template>
      </PageHeader>

      <div class="detail-grid">
        <section class="ui-card ui-card-pad">
          <h2 class="sec-title">📝 Informasi Resep</h2>
          <div class="info-list">
            <div class="info-row">
              <span>Deskripsi</span>
              <strong>{{ resep.deskripsi || 'Tidak ada deskripsi' }}</strong>
            </div>
            <div class="info-row">
              <span>Output Resep</span>
              <strong>{{ resep.porsi }} pcs/cup/porsi</strong>
            </div>
            <div class="info-row">
              <span>Waktu Buat</span>
              <strong>{{ resep.waktuBuat }} menit</strong>
            </div>
            <div class="info-row">
              <span>Catatan</span>
              <strong>{{ resep.catatan || '-' }}</strong>
            </div>
          </div>
        </section>

        <section class="ui-card ui-card-pad">
          <h2 class="sec-title">💰 Ringkasan HPP &amp; Margin</h2>
          <div class="info-list">
            <div class="info-row">
              <span>Total Bahan Baku</span>
              <strong>Rp {{ totalBahan.toLocaleString('id-ID') }}</strong>
            </div>
            <div class="info-row">
              <span>Overhead</span>
              <strong>Rp {{ overhead.toLocaleString('id-ID') }}</strong>
            </div>
            <div class="info-row">
              <span>Penyusutan Alat</span>
              <strong>Rp {{ penyusutan.toLocaleString('id-ID') }}</strong>
            </div>
            <div class="info-row">
              <span>Total Kemasan</span>
              <strong>Rp {{ totalKemasan.toLocaleString('id-ID') }}</strong>
            </div>
            <div class="info-row highlight">
              <span>HPP Total (1 Resep)</span>
              <strong>Rp {{ Math.round(resep.hpp || 0).toLocaleString('id-ID') }}</strong>
            </div>
            <div class="info-row highlight">
              <span>HPP per Pcs/Cup</span>
              <strong>Rp {{ Math.round(resep.hargaPerPorsi || 0).toLocaleString('id-ID') }}</strong>
            </div>
            <div class="info-row">
              <span>Harga Jual / Pcs</span>
              <strong class="text-navy">Rp {{ (resep.hargaJual || 0).toLocaleString('id-ID') }}</strong>
            </div>
            <div class="info-row">
              <span>Keuntungan</span>
              <span :class="['profit-pill', (resep.keuntungan || 0) >= 0 ? 'pos' : 'neg']">
                {{ (resep.keuntungan || 0) >= 0 ? '+' : '' }}{{ (resep.keuntungan || 0).toFixed(1) }}% (Rp {{ Math.max(0, Math.round((resep.hargaJual || 0) - (resep.hargaPerPorsi || 0))).toLocaleString('id-ID') }} / pcs)
              </span>
            </div>
          </div>
        </section>
      </div>

      <section class="ui-card ui-card-pad">
        <h2 class="sec-title">🍳 Daftar Bahan Baku</h2>
        <div v-if="resep.bahan.filter(b => b.jenis !== 'kemasan').length" class="ui-table-wrap">
          <table class="ui-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Nama Bahan</th>
                <th>Jumlah</th>
                <th class="text-right">Harga Satuan</th>
                <th class="text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(bahan, idx) in resep.bahan.filter(b => b.jenis !== 'kemasan')" :key="idx">
                <td>{{ idx + 1 }}</td>
                <td class="fw-bold">{{ bahan.namaBarang }}</td>
                <td>{{ bahan.jumlah }} {{ bahan.satuan }}</td>
                <td class="text-right">Rp {{ bahan.hargaSatuan.toLocaleString('id-ID') }}</td>
                <td class="text-right fw-bold">Rp {{ bahan.subtotal.toLocaleString('id-ID') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="empty-inline">Tidak ada data bahan baku</div>
      </section>

      <section class="ui-card ui-card-pad">
        <h2 class="sec-title">📦 Daftar Kemasan / Packaging</h2>
        <div v-if="resep.bahan.filter(b => b.jenis === 'kemasan').length" class="ui-table-wrap">
          <table class="ui-table">
            <thead>
              <tr>
                <th>No</th>
                <th>Nama Kemasan</th>
                <th>Jumlah</th>
                <th class="text-right">Harga Satuan</th>
                <th class="text-right">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(bahan, idx) in resep.bahan.filter(b => b.jenis === 'kemasan')" :key="idx">
                <td>{{ idx + 1 }}</td>
                <td class="fw-bold">{{ bahan.namaBarang }}</td>
                <td>{{ bahan.jumlah }} {{ bahan.satuan }}</td>
                <td class="text-right">Rp {{ bahan.hargaSatuan.toLocaleString('id-ID') }}</td>
                <td class="text-right fw-bold">Rp {{ bahan.subtotal.toLocaleString('id-ID') }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-else class="empty-inline">Tidak ada data kemasan</div>
      </section>

      <!-- Jual Modal -->
      <AppModal
        :show="showJualModal"
        title="💰 Catat Transaksi Penjualan"
        :subtitle="resep.nama"
        size="sm"
        @close="closeJualModal"
      >
        <div class="jual-body">
          <div class="ui-field">
            <label class="ui-label">Jumlah Terjual (Pcs / Cup / Porsi)</label>
            <input v-model.number="jualPorsi" type="number" min="1" class="ui-input" required />
          </div>
          <div class="jual-summary">
            <div class="js-row">
              <span>HPP per Pcs:</span>
              <span>Rp {{ Math.round(resep.hargaPerPorsi || 0).toLocaleString('id-ID') }}</span>
            </div>
            <div class="js-row">
              <span>Harga Jual per Pcs:</span>
              <span>Rp {{ (resep.hargaJual || 0).toLocaleString('id-ID') }}</span>
            </div>
            <div class="js-row js-total">
              <span>Total Pendapatan:</span>
              <strong>Rp {{ Math.round((resep.hargaJual || 0) * jualPorsi).toLocaleString('id-ID') }}</strong>
            </div>
            <div class="js-row text-emerald">
              <span>Total Keuntungan:</span>
              <strong>Rp {{ Math.round(((resep.hargaJual || 0) - (resep.hargaPerPorsi || 0)) * jualPorsi).toLocaleString('id-ID') }}</strong>
            </div>
          </div>
        </div>

        <template #footer>
          <button type="button" class="ui-btn ui-btn-secondary" @click="closeJualModal">Batal</button>
          <button type="button" class="ui-btn ui-btn-emerald" @click="submitPenjualan">Simpan Penjualan</button>
        </template>
      </AppModal>
    </template>

    <EmptyState
      v-else
      icon="📋"
      title="Resep tidak ditemukan"
      description="Data resep yang Anda cari tidak tersedia atau telah dihapus."
    >
      <button class="ui-btn ui-btn-primary ui-btn-sm" @click="goBack">← Kembali ke Daftar Resep</button>
    </EmptyState>
  </div>
</template>

<style scoped>
.page-stack {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  width: 100%;
}

.detail-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
  gap: 1rem;
}

.sec-title {
  margin: 0 0 0.9rem;
  font-size: 1rem;
  font-weight: 800;
  color: var(--brand-navy);
  padding-bottom: 0.45rem;
  border-bottom: 2px solid var(--border-color);
}

.info-list { display: flex; flex-direction: column; gap: 0.45rem; }
.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
  padding: 0.45rem 0;
  border-bottom: 1px dashed #e2e8f0;
  font-size: 0.88rem;
  color: var(--text-secondary);
  flex-wrap: wrap;
}
.info-row:last-child { border-bottom: none; }
.info-row.highlight {
  background: #eff6ff;
  padding: 0.55rem 0.75rem;
  border-radius: 8px;
  border-bottom: none;
  color: var(--brand-navy);
}

.text-navy { color: var(--brand-navy); }
.fw-bold { font-weight: 700; }

.profit-pill {
  padding: 0.3rem 0.65rem;
  border-radius: 8px;
  font-weight: 700;
  font-size: 0.82rem;
}
.profit-pill.pos { background: #dcfce7; color: #166534; }
.profit-pill.neg { background: #fee2e2; color: #b91c1c; }

.empty-inline {
  padding: 1.25rem;
  text-align: center;
  background: var(--bg-subtle);
  border-radius: 10px;
  color: var(--text-muted);
  font-size: 0.86rem;
}

.jual-body { display: flex; flex-direction: column; gap: 1rem; }
.jual-summary {
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 0.9rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  font-size: 0.88rem;
}
.js-row { display: flex; justify-content: space-between; color: var(--text-secondary); }
.js-total {
  border-top: 1px dashed var(--border-strong);
  padding-top: 0.45rem;
  margin-top: 0.2rem;
  color: var(--brand-navy);
  font-size: 0.98rem;
}
.text-emerald { color: var(--brand-emerald); }
</style>
