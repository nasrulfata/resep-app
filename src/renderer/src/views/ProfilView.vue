<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useProfilStore } from '../stores/profil'
import type { Profil } from '../stores/profil'
import PageHeader from '../components/ui/PageHeader.vue'

const auth = useAuthStore()
const profilStore = useProfilStore()

const isEditing = ref(false)
const form = ref<Profil>({
  nama: '',
  email: '',
  noTelp: '',
  alamat: '',
  kota: '',
  provinsi: '',
  kodePos: '',
  perusahaan: '',
  jabatan: '',
  namaBank: '',
  nomorRekening: '',
  atasNama: '',
  fotoQris: ''
})

const handleQrisUpload = (event: Event) => {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return

  const reader = new FileReader()
  reader.onload = (e) => {
    const img = new Image()
    img.onload = () => {
      const maxDim = 600
      let w = img.naturalWidth || 400
      let h = img.naturalHeight || 400
      if (w > maxDim || h > maxDim) {
        if (w >= h) {
          h = Math.round((h * maxDim) / w)
          w = maxDim
        } else {
          w = Math.round((w * maxDim) / h)
          h = maxDim
        }
      }
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(img, 0, 0, w, h)
        form.value.fotoQris = canvas.toDataURL('image/jpeg', 0.88)
      }
    }
    img.src = e.target?.result as string
  }
  reader.readAsDataURL(file)
}

const removeQris = () => {
  form.value.fotoQris = ''
}

onMounted(async () => {
  if (auth.user) {
    await profilStore.fetchProfil(auth.user.id)
    if (profilStore.profil) {
      form.value = { ...profilStore.profil }
    }
  }
})

const startEdit = () => {
  isEditing.value = true
}

const cancelEdit = () => {
  isEditing.value = false
  if (profilStore.profil) {
    form.value = { ...profilStore.profil }
  }
}

const saveProfil = async () => {
  if (!auth.user) return

  try {
    await profilStore.updateProfil(auth.user.id, form.value)
    alert('Profil berhasil diperbarui!')
    isEditing.value = false
  } catch (err) {
    alert('Error: ' + (err instanceof Error ? err.message : 'Unknown error'))
  }
}
</script>

<template>
  <div class="page-stack">
    <PageHeader
      eyebrow="Pengaturan Akun &amp; Pembayaran"
      title="👤 Profil &amp; Master Rekening"
      subtitle="Kelola data pengguna, informasi rekening bank, dan foto QRIS yang tampil di Invoice"
    >
      <template #actions>
        <button v-if="!isEditing" class="ui-btn ui-btn-primary" @click="startEdit">✏️ Edit Profil &amp; Rekening</button>
      </template>
    </PageHeader>

    <div v-if="!isEditing" class="profil-grid">
      <!-- Profile Summary Card -->
      <section class="ui-card ui-card-pad">
        <div class="profil-hero">
          <div class="avatar">{{ (auth.user?.nama || 'U').charAt(0).toUpperCase() }}</div>
          <div>
            <h2>{{ form.nama || auth.user?.nama }}</h2>
            <span class="role-badge">{{ auth.user?.role === 'admin' ? 'Administrator' : 'User' }}</span>
          </div>
        </div>

        <h3 class="sec-title">📧 Informasi Kontak &amp; Pekerjaan</h3>
        <div class="info-list">
          <div class="info-row"><span>Email</span><strong>{{ form.email || '-' }}</strong></div>
          <div class="info-row"><span>No. Telepon</span><strong>{{ form.noTelp || '-' }}</strong></div>
          <div class="info-row"><span>Perusahaan</span><strong>{{ form.perusahaan || '-' }}</strong></div>
          <div class="info-row"><span>Jabatan</span><strong>{{ form.jabatan || '-' }}</strong></div>
        </div>

        <h3 class="sec-title" style="margin-top: 1.25rem;">📍 Alamat</h3>
        <div class="info-list">
          <div class="info-row"><span>Alamat</span><strong>{{ form.alamat || '-' }}</strong></div>
          <div class="info-row"><span>Kota / Provinsi</span><strong>{{ form.kota || '-' }}, {{ form.provinsi || '-' }}</strong></div>
          <div class="info-row"><span>Kode Pos</span><strong>{{ form.kodePos || '-' }}</strong></div>
        </div>
      </section>

      <!-- Master Rekening & QRIS Card -->
      <section class="ui-card ui-card-pad payment-card">
        <h3 class="sec-title">💳 Master Rekening &amp; QRIS (Untuk Invoice)</h3>
        <div class="info-list">
          <div class="info-row"><span>Nama Bank</span><strong>{{ form.namaBank || '-' }}</strong></div>
          <div class="info-row"><span>Nomor Rekening</span><strong class="rek-text">{{ form.nomorRekening || '-' }}</strong></div>
          <div class="info-row"><span>Atas Nama</span><strong>{{ form.atasNama || '-' }}</strong></div>
        </div>

        <div class="qris-box">
          <div class="ui-label">Foto QRIS Pembayaran</div>
          <img v-if="form.fotoQris" :src="form.fotoQris" alt="QRIS" class="qris-preview" />
          <div v-else class="qris-empty">Belum ada foto QRIS diunggah</div>
        </div>
      </section>
    </div>

    <!-- Edit Mode -->
    <div v-else class="ui-card ui-card-pad">
      <div class="edit-sections">
        <div>
          <h3 class="sec-title">1. Informasi Pribadi &amp; Pekerjaan</h3>
          <div class="form-grid-2">
            <div class="ui-field">
              <label class="ui-label">Nama Lengkap</label>
              <input v-model="form.nama" type="text" class="ui-input" />
            </div>
            <div class="ui-field">
              <label class="ui-label">Email</label>
              <input v-model="form.email" type="email" class="ui-input" />
            </div>
            <div class="ui-field">
              <label class="ui-label">No. Telepon</label>
              <input v-model="form.noTelp" type="tel" class="ui-input" />
            </div>
            <div class="ui-field">
              <label class="ui-label">Perusahaan</label>
              <input v-model="form.perusahaan" type="text" class="ui-input" />
            </div>
            <div class="ui-field">
              <label class="ui-label">Jabatan</label>
              <input v-model="form.jabatan" type="text" class="ui-input" />
            </div>
          </div>
        </div>

        <div>
          <h3 class="sec-title">2. Alamat</h3>
          <div class="ui-field" style="margin-bottom: 0.85rem;">
            <label class="ui-label">Alamat Lengkap</label>
            <textarea v-model="form.alamat" rows="2" class="ui-textarea"></textarea>
          </div>
          <div class="form-grid-3">
            <div class="ui-field">
              <label class="ui-label">Kota</label>
              <input v-model="form.kota" type="text" class="ui-input" />
            </div>
            <div class="ui-field">
              <label class="ui-label">Provinsi</label>
              <input v-model="form.provinsi" type="text" class="ui-input" />
            </div>
            <div class="ui-field">
              <label class="ui-label">Kode Pos</label>
              <input v-model="form.kodePos" type="text" class="ui-input" />
            </div>
          </div>
        </div>

        <div>
          <h3 class="sec-title">3. Master Rekening &amp; Foto QRIS (Tampil di Invoice)</h3>
          <div class="form-grid-3" style="margin-bottom: 0.85rem;">
            <div class="ui-field">
              <label class="ui-label">Nama Bank</label>
              <input v-model="form.namaBank" type="text" placeholder="Contoh: BCA / BRI / Mandiri" class="ui-input" />
            </div>
            <div class="ui-field">
              <label class="ui-label">Nomor Rekening</label>
              <input v-model="form.nomorRekening" type="text" placeholder="Contoh: 1234567890" class="ui-input" />
            </div>
            <div class="ui-field">
              <label class="ui-label">Atas Nama Rekening</label>
              <input v-model="form.atasNama" type="text" placeholder="Contoh: ICAH's Homemade" class="ui-input" />
            </div>
          </div>
          <div class="ui-field">
            <label class="ui-label">Upload Foto QRIS</label>
            <input type="file" accept="image/*" class="ui-input" @change="handleQrisUpload" />
            <div v-if="form.fotoQris" class="qris-edit-preview">
              <img :src="form.fotoQris" alt="Preview QRIS" class="qris-preview" />
              <button type="button" class="ui-btn ui-btn-danger ui-btn-sm" @click="removeQris">🗑️ Hapus QRIS</button>
            </div>
          </div>
        </div>

        <div class="edit-footer">
          <button type="button" class="ui-btn ui-btn-secondary" @click="cancelEdit">Batal</button>
          <button type="button" class="ui-btn ui-btn-primary" @click="saveProfil">💾 Simpan Profil</button>
        </div>
      </div>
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

.profil-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 1rem;
}

.profil-hero {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding-bottom: 1.1rem;
  margin-bottom: 1.1rem;
  border-bottom: 1px solid var(--border-color);
}

.avatar {
  width: 64px;
  height: 64px;
  border-radius: 50%;
  background: var(--brand-navy);
  color: #ffffff;
  font-size: 1.6rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.profil-hero h2 { margin: 0 0 0.25rem; font-size: 1.15rem; color: var(--brand-navy); }
.role-badge {
  display: inline-block;
  background: #e0e7ff;
  color: #3730a3;
  font-size: 0.74rem;
  font-weight: 700;
  padding: 0.18rem 0.6rem;
  border-radius: 999px;
}

.sec-title {
  margin: 0 0 0.75rem;
  font-size: 0.95rem;
  font-weight: 800;
  color: var(--brand-navy);
  padding-bottom: 0.4rem;
  border-bottom: 2px solid var(--border-color);
}

.info-list { display: flex; flex-direction: column; gap: 0.45rem; }
.info-row {
  display: flex;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.4rem 0;
  border-bottom: 1px dashed #e2e8f0;
  font-size: 0.88rem;
  color: var(--text-secondary);
  flex-wrap: wrap;
}
.info-row:last-child { border-bottom: none; }

.payment-card { border-left: 5px solid var(--brand-navy); }
.rek-text { color: var(--brand-navy); font-size: 0.98rem; }

.qris-box {
  margin-top: 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.qris-preview {
  max-width: 170px;
  max-height: 200px;
  border-radius: 10px;
  border: 1px solid var(--border-strong);
  object-fit: contain;
  background: #ffffff;
  padding: 4px;
}

.qris-empty {
  padding: 1.25rem;
  background: var(--bg-subtle);
  border: 1px dashed var(--border-strong);
  border-radius: 10px;
  color: var(--text-muted);
  font-size: 0.84rem;
  text-align: center;
}

.edit-sections { display: flex; flex-direction: column; gap: 1.35rem; }
.form-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.85rem; }
.form-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.85rem; }

.qris-edit-preview {
  margin-top: 0.75rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
}

.edit-footer {
  display: flex;
  justify-content: flex-end;
  gap: 0.75rem;
  padding-top: 0.5rem;
  border-top: 1px solid var(--border-color);
}

@media (max-width: 680px) {
  .form-grid-2, .form-grid-3 { grid-template-columns: 1fr; }
}
</style>
