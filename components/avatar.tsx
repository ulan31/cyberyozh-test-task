import { avatarTone, getInitials } from '@/lib/format'
import { cn } from '@/lib/utils'

interface AvatarProps {
  name: string
  email: string
  size?: 'sm' | 'md'
  className?: string
}

const SIZES = {
  sm: 'h-8 w-8 text-[10px] ring-2 ring-surface',
  md: 'h-11 w-11 text-xs',
} as const

export function Avatar({ name, email, size = 'md', className }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-mono font-semibold uppercase tracking-wide',
        SIZES[size],
        avatarTone(email),
        className,
      )}
    >
      {getInitials(name)}
    </span>
  )
}

interface AvatarStackProps {
  people: ReadonlyArray<{ name: string; email: string }>
  max?: number
}

export function AvatarStack({ people, max = 4 }: AvatarStackProps) {
  const visible = people.slice(0, max)
  const rest = people.length - visible.length

  return (
    <div className="flex items-center">
      <div className="flex -space-x-2">
        {visible.map((person, index) => (
          <Avatar key={`${person.email}-${index}`} name={person.name} email={person.email} size="sm" />
        ))}
      </div>
      {rest > 0 ? (
        <span className="ml-2 font-mono text-[10px] uppercase tracking-wider text-cream/65">
          +{rest}
        </span>
      ) : null}
    </div>
  )
}
