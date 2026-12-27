<script setup lang="ts">
import { onMounted, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useResepStore } from '../stores/resep'
import { usePenjualanStore } from '../stores/penjualan'
import type { Resep } from '../stores/resep'
import PageHeader from '../components/ui/PageHeader.vue'
import AppModal from '../components/ui/AppModal.vue'
import EmptyState from '../components/ui/EmptyState.vue'

const router = useRouter()
const resepStore = useResepStore()
const penjualanStore = usePenjualanStore()

const searchQuery = ref('')

onMounted(() => {
  resepStore.fetchResep()
})

const filteredResep = computed(() => {
  const q = searchQuery.value.toLowerCase().trim()
  if (!q) return resepStore.items
  return resepStore.items.filter(
    (r) =>
      r.nama.toLowerCase().includes(q) ||
      (r.deskripsi && r.deskripsi.toLowerCase().includes(q))
  )
})

const deleteResep = async (id: number) => {
  if (confirm('Hapus resep ini?')) {
    try {
      await resepStore.deleteResep(id)
      alert('Resep berhasil dihapus!')
    } catch (err) {
      alert('Error: ' + (err instanceof Error ? err.message : 'Unknown error'))
    }
  }
}

const viewDetail = (resepId: number) => {
  router.push(`/resep/${resepId}`)
}

// Jual Modal Logic
const showJualModal = ref(false)
const selectedResepForJual = ref<Resep | null>(null)
const jualPorsi = ref(1)

const openJualModal = (resep: Resep) => {
  selectedResepForJual.value = resep
  jualPorsi.value = 1
  showJualModal.value = true
}

const closeJualModal = () => {
  showJualModal.value = false
  selectedResepForJual.value = null
}

const submitPenjualan = async () => {
  if (!selectedResepForJual.value || jualPorsi.value <= 0) return

  try {
    const r = selectedResepForJual.value
    const hpp = r.hargaPerPorsi || 0
    const hargaJual = r.hargaJual || 0
    const totalHarga = hargaJual * jualPorsi.value
    const totalHpp = hpp * jualPorsi.value
    const keuntungan = totalHarga - totalHpp

    await penjualanStore.addPenjualan({
      resepId: r.id!,
      namaResep: r.nama,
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
    <PageHeader
      eyebrow="Katalog &amp; HPP Produk"
      title="📋 Daftar Resep"
      subtitle="Master resep beserta HPP, harga jual per porsi, dan pencatatan penjualan langsung"
    >
      <template #actions>
        <router-link to="/resep/create" class="ui-btn ui-btn-primary">+ Buat Resep Baru</router-link>
      </template>
    </PageHeader>

    <div v-if="resepStore.items.length" class="ui-card ui-card-pad">
      <input
        v-model="searchQuery"
        type="text"
        placeholder="🔍 Cari nama resep atau deskripsi..."
        class="ui-input"
      />
    </div>

    <div v-if="resepStore.loading" class="ui-card ui-card-pad text-center">Memuat daftar resep...</div>
    <div v-else-if="resepStore.error" class="error-banner">{{ resepStore.error }}</div>
    <EmptyState
      v-else-if="!resepStore.items.length"
      icon="📋"
      title="Belum ada resep"
      description="Buat resep pertama Anda untuk menghitung HPP, overhead, dan harga jual."
    >
      <router-link to="/resep/create" class="ui-btn ui-btn-primary ui-btn-sm">+ Buat Resep Baru</router-link>
    </EmptyState>
    <EmptyState
      v-else-if="!filteredResep.length"
      icon="🔍"
      title="Resep tidak ditemukan"
      description="Coba kata kunci pencarian lain."
    />

    <div v-else class="resep-grid">
      <article v-for="resep in filteredResep" :key="resep.id" class="ui-card resep-card">
        <div class="rc-head">
          <h3>{{ resep.nama }}</h3>
          <span class="porsi-badge">{{ resep.porsi }} Pcs/Cup</span>
        </div>

        <p class="rc-desc">{{ resep.deskripsi || 'Tidak ada deskripsi' }}</p>

        <div class="rc-metrics">
          <div class="rc-row">
            <span>HPP 1 Resep</span>
            <strong>Rp {{ Math.round(resep.hpp || 0).toLocaleString('id-ID') }}</strong>
          </div>
          <div class="rc-row">
            <span>HPP per Pcs/Cup</span>
            <strong>Rp {{ Math.round(resep.hargaPerPorsi || 0).toLocaleString('id-ID') }}</strong>
          </div>
          <div class="rc-row">
            <span>Harga Jual / Pcs</span>
            <strong class="text-emerald">Rp {{ (resep.hargaJual || 0).toLocaleString('id-ID') }}</strong>
          </div>
          <div class="rc-row">
            <span>Keuntungan</span>
            <strong :class="(resep.keuntungan || 0) >= 0 ? 'text-emerald' : 'text-danger'">
              {{ (resep.keuntungan || 0) >= 0 ? '+' : '' }}{{ (resep.keuntungan || 0).toFixed(1) }}%
            </strong>
          </div>
          <div class="rc-row">
            <span>Komponen Bahan</span>
            <span>{{ resep.bahan.filter(b => b.jenis !== 'kemasan').length }} bahan</span>
          </div>
        </div>

        <div class="rc-foot">
          <button class="ui-btn ui-btn-emerald ui-btn-xs" @click="openJualModal(resep)">💰 Jual</button>
          <button class="ui-btn ui-btn-outline ui-btn-xs" @click="viewDetail(resep.id!)">Detail</button>
          <router-link :to="`/resep/${resep.id}/edit`" class="ui-btn ui-btn-secondary ui-btn-xs">Edit</router-link>
          <button class="ui-btn ui-btn-danger ui-btn-xs" @click="deleteResep(resep.id!)">Hapus</button>
        </div>
      </article>
    </div>

    <!-- Jual Modal -->
    <AppModal
      :show="showJualModal"
      title="💰 Catat Transaksi Penjualan"
      :subtitle="selectedResepForJual?.nama || ''"
      size="sm"
      @close="closeJualModal"
    >
      <div v-if="selectedResepForJual" class="jual-body">
        <div class="ui-field">
          <label class="ui-label">Jumlah Terjual (Pcs / Cup / Porsi)</label>
          <input v-model.number="jualPorsi" type="number" min="1" class="ui-input" required />
        </div>

        <div class="jual-summary">
          <div class="js-row">
            <span>HPP per Pcs/Cup/Porsi:</span>
            <span>Rp {{ Math.round(selectedResepForJual.hargaPerPorsi || 0).toLocaleString('id-ID') }}</span>
          </div>
          <div class="js-row">
            <span>Harga Jual per Pcs/Cup/Porsi:</span>
            <span>Rp {{ (selectedResepForJual.hargaJual || 0).toLocaleString('id-ID') }}</span>
          </div>
          <div class="js-row">
            <span>Total HPP ({{ jualPorsi }}x):</span>
            <span>Rp {{ Math.round((selectedResepForJual.hargaPerPorsi || 0) * jualPorsi).toLocaleString('id-ID') }}</span>
          </div>
          <div class="js-row js-total">
            <span>Total Pendapatan:</span>
            <strong>Rp {{ Math.round((selectedResepForJual.hargaJual || 0) * jualPorsi).toLocaleString('id-ID') }}</strong>
          </div>
          <div class="js-row text-emerald">
            <span>Total Keuntungan:</span>
            <strong>
              Rp {{ Math.round(((selectedResepForJual.hargaJual || 0) - (selectedResepForJual.hargaPerPorsi || 0)) * jualPorsi).toLocaleString('id-ID') }}
            </strong>
          </div>
        </div>
      </div>

      <template #footer>
        <button type="button" class="ui-btn ui-btn-secondary" @click="closeJualModal">Batal</button>
        <button type="button" class="ui-btn ui-btn-emerald" @click="submitPenjualan">Simpan Penjualan</button>
      </template>
    </AppModal>
  </div>
</template>

<style scoped>
.page-stack {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
  width: 100%;
}

.error-banner {
  background: #fef2f2;
  color: #b91c1c;
  border: 1px solid #fecaca;
  border-radius: 14px;
  padding: 1rem;
  text-align: center;
}

.resep-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 1rem;
}

.resep-card {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}
.resep-card:hover {
  transform: translateY(-2px);
}

.rc-head {
  background: linear-gradient(135deg, #172d4d 0%, #254778 100%);
  color: #ffffff;
  padding: 1rem 1.15rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.75rem;
}

.rc-head h3 {
  margin: 0;
  font-size: 1.02rem;
  font-weight: 700;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.porsi-badge {
  background: rgba(255, 255, 255, 0.2);
  padding: 0.22rem 0.65rem;
  border-radius: 999px;
  font-size: 0.74rem;
  font-weight: 700;
  flex-shrink: 0;
}

.rc-desc {
  margin: 0;
  padding: 0.85rem 1.15rem 0;
  color: var(--text-muted);
  font-size: 0.84rem;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.rc-metrics {
  padding: 0.85rem 1.15rem;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  flex: 1;
}

.rc-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 0.84rem;
  color: var(--text-secondary);
  padding-bottom: 0.35rem;
  border-bottom: 1px dashed #e2e8f0;
}
.rc-row:last-child { border-bottom: none; padding-bottom: 0; }

.text-emerald { color: var(--brand-emerald); }
.text-danger { color: var(--brand-danger); }

.rc-foot {
  padding: 0.8rem 1.15rem;
  background: var(--bg-subtle);
  border-top: 1px solid var(--border-color);
  display: flex;
  gap: 0.4rem;
  flex-wrap: wrap;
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
</style>
