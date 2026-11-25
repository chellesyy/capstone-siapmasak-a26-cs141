import { rupiah } from '../utils/format'

export default function KartuCabang({ c }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 py-3.5">
      <div>
        <p className="m-0 font-bold text-[#22302B]">{c.nama}</p>
        {c.sudah_lapor ? (
          <>
            <p className="m-0 font-semibold text-[#2F6F5E]">
              <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#2F6F5E]" />
              Sudah lapor
            </p>
            <p className="m-0 text-[#5B6B65]">Omzet {rupiah(c.omzet)}</p>
            <p className="m-0 text-[#5B6B65]">Sisa {c.total_sisa} porsi</p>
          </>
        ) : (
          <p className="m-0 font-semibold text-[#B4443A]">
            <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#B4443A]" />
            Belum lapor
          </p>
        )}
      </div>

      {c.sudah_lapor && (
        <div className="text-right">
          <p className="m-0 text-[#5B6B65]">Terbuang</p>
          <p className="m-0 font-bold text-[#B4443A]">{rupiah(c.rupiah_terbuang)}</p>
        </div>
      )}
    </div>
  )
}