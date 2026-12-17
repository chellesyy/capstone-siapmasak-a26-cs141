import { UtensilsCrossed } from 'lucide-react'
import culinaryHero from '@/assets/culinary-hero.webp'
import { Logo } from '@/components/Layout'

export default function LoginShowcase() {
  return (
    <section
      aria-label="Showcase kuliner SiapMasak"
      className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#F8C5C7] via-[#FAF7F1] to-[#F4AEB3]/85 p-5 sm:p-7 lg:p-9"
    >
      {/* Bentuk dekoratif organik halus untuk kedalaman visual */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rotate-12 rounded-[48px] bg-[#D97968]/20"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-16 left-12 h-48 w-48 rounded-full bg-[#FAF7F1]/75"
      />

      {/* Baris atas: Logo SiapMasak & badge */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div className="rounded-full bg-[#FFFDF9] px-3.5 py-1.5 shadow-card">
          <Logo />
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-forest/15 bg-[#FFFDF9]/90 px-3.5 py-1.5 text-xs font-bold text-forest shadow-card">
          <UtensilsCrossed size={14} className="text-emerald" />
          Smart Food Business Management
        </span>
      </div>

      {/* Komposisi foto kuliner utama & ringkasan editorial */}
      <div className="relative z-10 my-5 grid items-center gap-5 sm:my-7 sm:grid-cols-12 lg:gap-7">
        <div className="relative mx-auto w-full max-w-[270px] sm:col-span-6 sm:max-w-none">
          <div
            aria-hidden="true"
            className="absolute inset-x-3 -bottom-2.5 top-2.5 -rotate-2 rounded-[26px] bg-[#D97968]/25"
          />
          <figure className="login-photo-frame relative overflow-hidden rounded-[26px] border-[3px] border-[#FFFDF9] bg-[#FFFDF9] shadow-lift sm:-rotate-1">
            <div className="aspect-[4/3] w-full overflow-hidden sm:aspect-[5/4] lg:aspect-[4/3]">
              <img
                src={culinaryHero}
                alt="Sajian hidangan kuliner lengkap, lauk pauk, ikan bakar, tumisan, dan minuman segar di atas meja"
                className="login-photo-img h-full w-full object-cover object-center"
              />
            </div>
            <figcaption className="flex items-center justify-between gap-2 border-t border-forest/10 bg-[#FFFDF9] px-3.5 py-2.5">
              <span className="text-xs font-bold text-[#202923]">
                Lebih terencana, minim pemborosan.
              </span>
              <span className="shrink-0 rounded-full bg-sage px-2.5 py-0.5 text-[11px] font-bold text-forest">
                SiapMasak
              </span>
            </figcaption>
          </figure>
        </div>

        <div className="sm:col-span-6">
          <h2 className="text-[1.75rem] font-extrabold leading-[1.12] tracking-[-0.03em] text-[#202923] sm:text-3xl lg:text-[2.15rem]">
            Kelola Usaha Kuliner, Lebih Mudah.
          </h2>
          <p className="mt-3 text-sm font-medium leading-relaxed text-[#6F7771] lg:text-[0.95rem]">
            Pantau operasional cabang, analisis sisa makanan, dan rencanakan kebutuhan masak dalam satu platform.
          </p>
        </div>
      </div>

      {/* Catatan kaki singkat di panel showcase */}
      <div className="relative z-10 flex items-center justify-between gap-2 pt-1 text-xs font-medium text-[#6F7771]">
        <span>Operasional Harian &amp; Perencanaan Porsi</span>
        <span className="font-bold text-forest">Multi-Cabang</span>
      </div>
    </section>
  )
}