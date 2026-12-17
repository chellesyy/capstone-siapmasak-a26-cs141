/** Gambar cabang nonaktif: bangunan kosong monokrom. Ganti file ini dengan foto sendiri bila ada. */
export const INACTIVE_BRANCH_IMAGE = '/images/branch-inactive.webp'

const backendUrl = import.meta.env.VITE_API_URL || ''
const origin = /^https?:\/\//.test(backendUrl) ? new URL(backendUrl).origin : ''

/** URL gambar unggahan dari backend (path relatif) menjadi URL yang bisa dimuat browser. */
export const assetUrl = (p) => (!p ? null : /^(https?:|blob:|data:)/.test(p) ? p : origin + p)

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const MAX_IMAGE_MB = 3
/** Mengembalikan pesan error, atau null bila file layak diunggah. Isi file (bukan hanya ekstensi) ikut diperiksa. */
export async function checkImage(file) {
  if (!file) return 'Pilih file gambar terlebih dahulu.'
  if (!IMAGE_TYPES.includes(file.type)) return 'Format tidak didukung. Gunakan JPG, PNG, atau WebP.'
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return `Ukuran gambar maksimal ${MAX_IMAGE_MB} MB.`
  const b = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const jpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
  const png = [0x89, 0x50, 0x4e, 0x47].every((v, i) => b[i] === v)
  const webp = String.fromCharCode(...b.slice(0, 4)) === 'RIFF' && String.fromCharCode(...b.slice(8, 12)) === 'WEBP'
  return jpg || png || webp ? null : 'File bukan gambar yang valid. Gunakan JPG, PNG, atau WebP.'
}
