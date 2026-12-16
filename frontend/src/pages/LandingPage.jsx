import { ArrowRight, BadgeCheck, CookingPot, Fish, Leaf, MapPin, UtensilsCrossed } from 'lucide-react'
import { Link } from 'react-router-dom'
import heroImage from '@/assets/beranda-hero.jpg'
import menuImage from '@/assets/culinary-hero.png'
import menuData from '@/mocks/menus.json'
import { rupiah } from '@/lib/format'

const menuDetails = {
  'Rendang Daging': ['Daging dimasak dengan rempah pilihan hingga kaya rasa.', '43% 26%'],
  'Ayam Pop': ['Ayam lembut dengan bumbu gurih khas masakan Minang.', '76% 18%'],
  'Gulai Ikan Kakap': ['Ikan kakap dengan kuah gulai berbumbu rempah Nusantara.', '55% 69%'],
  'Dendeng Balado': ['Dendeng dengan sambal balado bercita rasa pedas gurih.', '15% 23%'],
  'Ayam Bakar': ['Ayam berbumbu yang dibakar dan cocok dinikmati bersama nasi hangat.', '76% 80%'],
  'Telur Balado': ['Telur dengan balutan sambal balado yang kaya rasa.', '18% 15%'],
  'Gulai Tunjang': ['Olahan tunjang dengan kuah gulai rempah.', '48% 25%'],
}
const categoryLabels = { daging: 'Olahan daging', ayam: 'Olahan ayam', ikan: 'Olahan ikan', telur: 'Olahan telur' }
const menu = menuData.map((item) => {
  const [description, position] = menuDetails[item.name]
  return { ...item, description, position, priceLabel: rupiah(item.price), categoryLabel: categoryLabels[item.category] }
})
const branches = [
  { id: 1, name: 'Khatib Sulaiman', label: 'Cabang induk' },
  { id: 2, name: 'Veteran', label: 'Cabang 2' },
  { id: 3, name: 'Siteba', label: 'Cabang 3' },
  { id: 4, name: 'Kampung', label: 'Cabang 4' },
]

function LocationSeal() {
  return (
    <div className="grid h-[5.5rem] w-[5.5rem] shrink-0 rotate-[-9deg] place-items-center rounded-full border-[3px] border-dashed border-coral bg-[#FFF1EC] text-center text-[#A74332] shadow-card sm:h-24 sm:w-24">
      <span className="text-[9px] font-extrabold uppercase leading-tight tracking-[0.12em] sm:text-[10px]">
        Kuliner khas
        <strong className="mt-1 block text-sm tracking-normal sm:text-base">Padang</strong>
      </span>
    </div>
  )
}

function RestaurantBrand() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="grid h-9 w-9 place-items-center rounded-2xl bg-forest text-white shadow-card sm:h-10 sm:w-10"><CookingPot size={19} /></span>
      <span className="leading-tight">
        <span className="block text-[9px] font-bold text-soft sm:text-[10px]">RUMAH MAKAN IKAN BAKAR</span>
        <span className="block text-sm font-extrabold tracking-tight text-forest sm:text-base">Khatib Sulaiman</span>
      </span>
    </span>
  )
}

export default function LandingPage() {
  return (
    <div className="min-h-dvh overflow-hidden bg-[#FBFAF7] text-ink">
      <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
        <Link to="/" aria-label="Rumah Makan Ikan Bakar Khatib Sulaiman, beranda" className="rounded-full bg-white px-3 py-2 shadow-card">
          <RestaurantBrand />
        </Link>
        <nav aria-label="Navigasi utama" className="hidden items-center gap-8 text-sm font-bold text-soft md:flex">
          <a href="#menu" className="transition hover:text-forest">Menu</a>
          <a href="#tentang" className="transition hover:text-forest">Tentang Kami</a>
          <a href="#cabang" className="transition hover:text-forest">Cabang</a>
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <a href="#menu" className="hidden h-11 items-center gap-2 rounded-full border border-forest/15 bg-white px-4 text-sm font-bold text-forest transition hover:border-forest sm:inline-flex">
            <UtensilsCrossed size={16} /> Jelajahi Menu
          </a>
          <Link to="/login" className="inline-flex h-11 items-center gap-2 rounded-full bg-forest px-5 text-sm font-bold text-white shadow-card transition hover:-translate-y-0.5 hover:bg-emerald">
            Masuk <ArrowRight size={16} />
          </Link>
        </div>
      </header>

      <main>
        <section id="andalan" className="relative isolate mx-auto grid max-w-7xl items-center gap-8 px-5 pb-14 pt-5 sm:px-8 sm:pb-20 lg:min-h-[590px] lg:grid-cols-2 lg:gap-10 lg:px-12 lg:pb-20 lg:pt-8">
          <div aria-hidden="true" className="pointer-events-none absolute -left-32 top-5 -z-10 h-80 w-80 rounded-full border border-[#E8E7DF] sm:h-[28rem] sm:w-[28rem]" />
          <div aria-hidden="true" className="pointer-events-none absolute -left-20 top-16 -z-10 h-64 w-64 rounded-full border border-[#EFEEE8] sm:h-96 sm:w-96" />

          <div className="rise relative z-10">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full bg-[#E7F1E5] px-4 py-2 text-xs font-extrabold uppercase tracking-[0.1em] text-forest">
                <Leaf size={15} /> UMKM kuliner Padang
              </span>
              <span className="rounded-sm border-2 border-coral px-2 py-1 text-[10px] font-black uppercase tracking-[0.1em] text-coral sm:text-xs">
                Ikan bakar &amp; lauk Minang
              </span>
            </div>

            <div className="mt-5 flex items-center justify-between gap-4 sm:mt-7 lg:justify-start lg:gap-5">
              <h1 className="max-w-[13ch] text-[clamp(2.8rem,8vw,5.6rem)] font-extrabold leading-[0.94] tracking-[-0.06em] text-[#70432E]">
                Rasa Minang,
                <span className="block text-forest">hangat bersama.</span>
              </h1>
              <div className="lg:hidden"><LocationSeal /></div>
            </div>

            <p className="mt-5 max-w-lg text-sm leading-6 text-soft sm:mt-6 sm:text-base sm:leading-7">
              Rumah Makan Ikan Bakar Khatib Sulaiman menyajikan ikan bakar dan aneka lauk bercita rasa Minang untuk dinikmati bersama keluarga.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <a href="#menu" className="inline-flex h-12 items-center gap-2 rounded-full bg-[#4B2D20] px-5 text-sm font-extrabold text-white shadow-card transition hover:-translate-y-0.5 hover:bg-forest sm:px-6">
                Pilih Menu <ArrowRight size={17} />
              </a>
              <Link to="/login" className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-[#4B2D20] bg-white/70 px-5 text-sm font-extrabold text-[#4B2D20] transition hover:bg-[#4B2D20] hover:text-white sm:px-6">
                Login Pengelola
              </Link>
            </div>

            <div className="mt-6 flex items-center gap-2 text-xs font-semibold text-soft sm:text-sm">
              <MapPin size={16} className="shrink-0 text-emerald" />
              <span>Rasa rumahan, pilihan untuk semua</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[620px] lg:ml-auto">
            <div aria-hidden="true" className="absolute inset-x-8 bottom-0 top-4 -rotate-3 rounded-[44%_56%_54%_46%/48%_44%_56%_52%] bg-[#E9EFE5] sm:inset-x-12 sm:top-0" />
            <div className="relative mx-auto aspect-[1.12/1] w-full max-w-[580px] overflow-hidden rounded-[46%_54%_50%_50%/45%_45%_55%_55%] border-[7px] border-white bg-[#EAE5DC] shadow-lift sm:border-[10px]">
              <img src={heroImage} alt="Aneka hidangan Nusantara tersaji di atas meja" className="h-full w-full object-cover object-[50%_56%]" />
            </div>
            <div className="absolute -left-1 top-[12%] rounded-2xl border border-white bg-white/95 px-3 py-2.5 shadow-lift sm:-left-4 sm:px-4 sm:py-3">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald">Dari dapur kami</p>
              <p className="mt-1 text-xs font-extrabold text-forest sm:text-sm">Untuk santap bersama</p>
            </div>
            <div className="absolute -bottom-2 right-1 flex items-center gap-2 rounded-2xl bg-white px-3 py-2.5 shadow-lift sm:bottom-4 sm:-right-1 sm:gap-3 sm:px-4 sm:py-3">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#E7F1E5] text-forest"><CookingPot size={19} /></span>
              <span className="text-xs font-extrabold leading-tight text-forest sm:text-sm">Rasa Minang<br />untuk keluarga</span>
            </div>
            <div className="absolute right-0 top-2 hidden lg:block"><LocationSeal /></div>
          </div>
        </section>

        <section id="tentang" className="bg-[#F3F4EC] px-5 py-12 sm:px-8 sm:py-16 lg:px-12">
          <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-2 lg:gap-14">
            <div className="relative mx-auto w-full max-w-[560px]">
              <div aria-hidden="true" className="absolute -inset-3 rotate-2 rounded-[30px] bg-[#DDE8D8]" />
              <img src={menuImage} alt="Aneka hidangan yang disajikan Rumah Makan Ikan Bakar Khatib Sulaiman" className="relative aspect-[4/3] w-full rounded-[26px] border-[7px] border-white object-cover object-[50%_68%] shadow-lift sm:border-[9px]" loading="lazy" />
              <div className="absolute -bottom-3 right-2 flex items-center gap-2 rounded-2xl bg-white px-4 py-3 shadow-card sm:right-5">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#E7F1E5] text-forest"><Fish size={19} /></span>
                <span className="text-xs font-extrabold leading-tight text-forest">Olahan ikan<br />dan lauk Nusantara</span>
              </div>
            </div>
            <div className="pt-3 lg:pt-0">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-emerald">Cerita kami</p>
              <h2 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-[#4B2D20] sm:text-4xl">
                Rumah Makan Ikan Bakar Khatib Sulaiman, hangatnya rasa Nusantara
              </h2>
              <p className="mt-5 text-sm leading-7 text-soft sm:text-base">
                Rumah Makan Ikan Bakar Khatib Sulaiman adalah usaha kuliner UMKM yang menghadirkan sajian ikan dan aneka lauk dengan cita rasa rumahan. Kami ingin setiap hidangan terasa akrab, mengenyangkan, dan nikmat disantap bersama keluarga.
              </p>
              <p className="mt-3 text-sm leading-7 text-soft sm:text-base">
                Selain olahan ikan, tersedia pilihan ayam, daging, dan lauk bercita rasa Nusantara. Pilih menu favoritmu dan dukung usaha kuliner lokal.
              </p>
              <a href="#menu" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#4B2D20] px-5 text-sm font-extrabold text-white transition hover:bg-forest">
                Lihat semua menu <ArrowRight size={17} />
              </a>
            </div>
          </div>
        </section>

        <section id="cabang" className="bg-[#FBFAF7] px-5 py-12 sm:px-8 sm:py-16 lg:px-12">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-emerald">Kehadiran kami</p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#4B2D20] sm:text-3xl">Cabang di Padang</h2>
              <p className="mt-3 text-sm leading-6 text-soft sm:text-base">
                Kunjungi Rumah Makan Ikan Bakar Khatib Sulaiman di area cabang berikut.
              </p>
            </div>
            <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {branches.map((branch) => (
                <article key={branch.id} className="rounded-[22px] border border-[#EEECE5] bg-white p-5 shadow-card">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#E7F1E5] text-forest"><MapPin size={20} /></span>
                  <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.12em] text-emerald">{branch.label}</p>
                  <h3 className="mt-1 text-base font-extrabold text-ink">{branch.name}</h3>
                  <p className="mt-2 text-xs font-semibold text-soft">Padang, Sumatera Barat</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="menu" className="relative bg-white px-5 py-12 sm:px-8 sm:py-16 lg:px-12">
          <div className="mx-auto max-w-7xl">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-emerald">Dimasak dengan cita rasa rumahan</p>
                <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#4B2D20] sm:text-3xl">Semua menu kami</h2>
              </div>
              <span className="inline-flex items-center gap-2 pb-1 text-xs font-semibold text-soft sm:text-sm">
                <BadgeCheck size={17} className="text-emerald" /> {menu.filter((item) => item.active).length} menu tersedia
              </span>
            </div>

            <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {menu.map((item, index) => (
                <article key={item.id} className={`group overflow-hidden rounded-[24px] border border-[#EEECE5] bg-[#FBFAF7] transition duration-200 hover:-translate-y-1 hover:shadow-lift ${item.active ? '' : 'opacity-75'}`}>
                  <div className="relative h-48 overflow-hidden bg-[#EAE5DC] sm:h-52">
                    <img
                      src={item.category === 'ikan' ? heroImage : menuImage}
                      alt={item.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      style={{ objectPosition: item.position }}
                    />
                    {!item.active
                      ? <span className="absolute left-3 top-3 rounded-full bg-ink/80 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-white">Tidak tersedia</span>
                      : item.name === 'Ayam Bakar' && <span className="absolute left-3 top-3 rounded-full bg-[#FFF1EC] px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.08em] text-[#A74332]">Menu andalan</span>}
                  </div>
                  <div className="p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-emerald">{item.categoryLabel}</p>
                        <h3 className="mt-1 text-base font-extrabold text-ink sm:text-lg">{item.name}</h3>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#E7F1E5] px-3 py-2 text-xs font-extrabold text-forest sm:text-sm">{item.priceLabel}</span>
                    </div>
                    <p className="mt-3 min-h-10 text-xs leading-5 text-soft sm:text-sm">{item.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-6 sm:px-8 lg:px-12">
        <RestaurantBrand />
        <p className="text-xs font-semibold text-soft">Sajian Nusantara, hangat untuk dinikmati bersama.</p>
        <Link to="/login" className="text-xs font-extrabold text-forest hover:text-emerald">Masuk ke SiapMasak <ArrowRight size={14} className="ml-1 inline" /></Link>
      </footer>
    </div>
  )
}
