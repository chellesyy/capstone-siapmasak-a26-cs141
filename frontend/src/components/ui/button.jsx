import { Slot } from '@radix-ui/react-slot'
import { cva } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const variants = cva('inline-flex items-center justify-center gap-2 rounded-full text-sm font-bold transition active:scale-[.97] disabled:pointer-events-none disabled:opacity-45 sm:text-base', {
  variants: {
    variant: {
      primary: 'bg-forest text-white shadow-card hover:bg-emerald',
      soft: 'bg-mint text-forest hover:bg-[#d1eedd]',
      ghost: 'text-soft hover:bg-sage',
      danger: 'bg-coral text-white shadow-card hover:bg-[#B04432]',
      outlineDanger: 'bg-white text-coral ring-1 ring-coral/30 hover:bg-coral-soft',
    },
    size: { md: 'h-11 px-5 sm:h-12 sm:px-6', lg: 'h-12 px-6 sm:h-14 sm:px-8', icon: 'h-11 w-11' },
  },
  defaultVariants: { variant: 'primary', size: 'md' },
})
export function Button({ asChild, className, variant, size, ...props }) {
  const C = asChild ? Slot : 'button'
  return <C type={asChild ? undefined : 'button'} className={cn(variants({ variant, size }), className)} {...props} />
}
