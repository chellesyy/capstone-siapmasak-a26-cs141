import { categoryOf } from '@/lib/categories'
import { cn } from '@/lib/utils'

export default function CategoryIcon({ category, className }) {
  const { Icon, solid, label } = categoryOf(category)
  return <span title={label} className={cn('grid shrink-0 place-items-center text-forest', solid, className)}><Icon size="55%" aria-hidden="true" /></span>
}
