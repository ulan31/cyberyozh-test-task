import type { SVGProps } from 'react'

/** Six-spoke asterisk mark used as the publication logo. */
export function LogoMark(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" {...props}>
      <path
        d="M16 3v26M5.5 9.5l21 13M26.5 9.5l-21 13"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  )
}
