import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }

function base({ size = 22, ...rest }: P, children: React.ReactNode) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
      {children}
    </svg>
  )
}

export const IconSun = (p: P) => base(p, <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>)
export const IconTimeline = (p: P) => base(p, <><path d="M8 3v3M16 3v3" /><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M7 11h6M7 15h10" /></>)
export const IconTarget = (p: P) => base(p, <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /></>)
export const IconInbox = (p: P) => base(p, <><path d="M3 13l2.5-7.5A2 2 0 0 1 7.4 4h9.2a2 2 0 0 1 1.9 1.5L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M3 13h5l1.5 2.5h5L16 13h5" /></>)
export const IconMore = (p: P) => base(p, <><circle cx="5" cy="12" r="1.4" fill="currentColor" /><circle cx="12" cy="12" r="1.4" fill="currentColor" /><circle cx="19" cy="12" r="1.4" fill="currentColor" /></>)
export const IconPlus = (p: P) => base(p, <path d="M12 5v14M5 12h14" />)
export const IconCheck = (p: P) => base(p, <path d="M5 12.5l4.5 4.5L19 7.5" />)
export const IconStar = ({ filled, ...p }: P & { filled?: boolean }) =>
  base(p, <path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" fill={filled ? 'currentColor' : 'none'} />)
export const IconLeft = (p: P) => base(p, <path d="M15 5l-7 7 7 7" />)
export const IconRight = (p: P) => base(p, <path d="M9 5l7 7-7 7" />)
export const IconTrash = (p: P) => base(p, <><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" /></>)
export const IconClose = (p: P) => base(p, <path d="M6 6l12 12M18 6L6 18" />)
export const IconAlert = (p: P) => base(p, <><path d="M12 3l9.5 17h-19z" /><path d="M12 10v4M12 17.5v.01" /></>)
export const IconClock = (p: P) => base(p, <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>)
export const IconMessage = (p: P) => base(p, <path d="M4 5h16v11H9l-5 4z" />)
export const IconCalendarMove = (p: P) => base(p, <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v3M16 3v3M9 14h6M13 11.5l2.5 2.5-2.5 2.5" /></>)
