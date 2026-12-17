import { cn } from '@/lib/utils'

export default function BrandMark({ className, alt = '' }) {
  return (
    <img src={import.meta.env.BASE_URL + 'images/siapmasak-logo.webp'} alt={alt} width={160} height={160}
      className={cn('size-9 shrink-0 object-contain sm:size-10', className)} />
  )
}
