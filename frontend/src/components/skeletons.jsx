/** Skeleton per halaman: bentuk dan tinggi mengikuti komponen aslinya agar layout tidak melompat. */
import { Sk, SkeletonWrap } from './common'

const rows = (n) => Array.from({ length: n }, (_, i) => i)

export const BerandaSkeleton = () => (
  <SkeletonWrap>
    <Sk className="mb-4 h-5 w-72 max-w-full rounded-full" />
    <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-12">
      <Sk className="col-span-2 h-60 rounded-hero lg:col-span-7 lg:row-span-2 lg:h-auto lg:min-h-[19rem]" />
      <Sk className="col-span-2 h-36 lg:col-span-5" />
      <Sk className="h-36 lg:col-span-2" /><Sk className="h-36 lg:col-span-3" />
    </div>
    <div className="mb-3 mt-8 flex items-center justify-between"><Sk className="h-6 w-40 rounded-full" /><Sk className="h-5 w-24 rounded-full" /></div>
    <div className="grid gap-3 md:grid-cols-2 md:gap-4 xl:grid-cols-4">{rows(4).map((i) => <Sk key={i} className="h-72" />)}</div>
  </SkeletonWrap>
)

export const GrafikSkeleton = () => (
  <SkeletonWrap className="grid grid-cols-1 gap-4 lg:grid-cols-12">
    <Sk className="h-72 rounded-hero lg:col-span-12 lg:h-64" />
    <Sk className="h-[22rem] rounded-hero lg:col-span-6" /><Sk className="h-[22rem] rounded-hero lg:col-span-6" />
    <div className="card lg:col-span-12">
      <Sk className="h-5 w-40 rounded-full" /><Sk className="mt-2 h-3 w-56 rounded-full" />
      <div className="mt-5 grid gap-3">{rows(5).map((i) => <div key={i} className="flex items-center gap-3"><Sk className="h-12 w-12 shrink-0 !rounded-2xl" /><div className="grid flex-1 gap-2"><Sk className="h-4 w-1/3 rounded-full" /><Sk className="h-3 w-full rounded-full" /></div></div>)}</div>
    </div>
  </SkeletonWrap>
)

export const CardGridSkeleton = ({ count = 6, media = 'h-32', lines = 3 }) => (
  <SkeletonWrap className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">
    {rows(count).map((i) => (
      <div key={i} className="card flex flex-col">
        <Sk className={`${media} !rounded-[18px]`} />
        <Sk className="mt-4 h-5 w-2/3 rounded-full" />
        <div className="mt-3 grid gap-2.5">{rows(lines).map((j) => <Sk key={j} className="h-4 w-full rounded-full" />)}</div>
        <Sk className="mt-4 h-12 w-full !rounded-full" />
      </div>
    ))}
  </SkeletonWrap>
)

export const TableSkeleton = ({ rowsCount = 5, cols = 5 }) => (
  <div className="card overflow-hidden !p-0">
    <div className="flex gap-4 border-b border-forest/5 p-4">{rows(cols).map((i) => <Sk key={i} className="h-4 flex-1 rounded-full" />)}</div>
    {rows(rowsCount).map((r) => <div key={r} className="flex items-center gap-4 border-b border-forest/5 p-4 last:border-0">{rows(cols).map((i) => <Sk key={i} className={`h-4 flex-1 rounded-full ${i === 0 ? 'max-w-[35%]' : ''}`} />)}</div>)}
  </div>
)

export const BranchDetailSkeleton = () => (
  <SkeletonWrap className="grid gap-4">
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">{rows(5).map((i) => <Sk key={i} className={`h-28 ${i === 4 ? 'col-span-2 md:col-span-1' : ''}`} />)}</div>
    <div><Sk className="mb-3 h-6 w-56 rounded-full" /><TableSkeleton rowsCount={5} cols={5} /></div>
    <div><Sk className="mb-3 h-6 w-56 rounded-full" /><TableSkeleton rowsCount={4} cols={5} /></div>
  </SkeletonWrap>
)

export const RencanaSkeleton = () => (
  <SkeletonWrap>
    <Sk className="h-44 rounded-hero md:h-48" />
    <Sk className="my-4 h-4 w-2/3 rounded-full" />
    <div className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-3">{rows(6).map((i) => <Sk key={i} className="h-52" />)}</div>
  </SkeletonWrap>
)

export const TempelSkeleton = () => (
  <SkeletonWrap className="grid gap-4 xl:grid-cols-12">
    <div className="card h-fit xl:col-span-5"><div className="grid gap-3 sm:grid-cols-2"><Sk className="h-12 !rounded-field" /><Sk className="h-12 !rounded-field" /></div><Sk className="mt-4 h-60" /><Sk className="mt-4 h-14 !rounded-full" /></div>
    <Sk className="min-h-[22rem] rounded-hero xl:col-span-7" />
  </SkeletonWrap>
)
