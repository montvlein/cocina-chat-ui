import { Component, JSX } from 'solid-js'

type IconProps = {
  class?: string
  size?: 'sm' | 'md' | 'lg'
}

const sizeClass = (size?: IconProps['size']) => {
  if (size === 'sm') return 'ico ico-sm'
  if (size === 'lg') return 'ico ico-lg'
  return 'ico'
}

export const IconSearch: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''}`} viewBox="0 0 24 24">
    <circle cx="11" cy="11" r="7" />
    <line x1="16.5" y1="16.5" x2="22" y2="22" />
  </svg>
)

export const IconSend: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''}`} viewBox="0 0 24 24" style={{ stroke: '#fff' }}>
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </svg>
)

export const IconUsers: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''}`} viewBox="0 0 24 24">
    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
)

export const IconMore: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''}`} viewBox="0 0 24 24">
    <circle cx="12" cy="5" r="1" />
    <circle cx="12" cy="12" r="1" />
    <circle cx="12" cy="19" r="1" />
  </svg>
)

export const IconChevronDown: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''}`} viewBox="0 0 24 24">
    <polyline points="6 9 12 15 18 9" />
  </svg>
)

export const IconChevronLeft: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''}`} viewBox="0 0 24 24">
    <polyline points="15 18 9 12 15 6" />
  </svg>
)

export const IconMenu: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''}`} viewBox="0 0 24 24">
    <line x1="4" y1="6" x2="20" y2="6" />
    <line x1="4" y1="12" x2="20" y2="12" />
    <line x1="4" y1="18" x2="20" y2="18" />
  </svg>
)

export const IconClose: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''}`} viewBox="0 0 24 24">
    <line x1="18" y1="6" x2="6" y2="18" />
    <line x1="6" y1="6" x2="18" y2="18" />
  </svg>
)

export const IconBell: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''}`} viewBox="0 0 24 24">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
)

export const IconSettings: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''}`} viewBox="0 0 24 24">
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
  </svg>
)

export const IconReply: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''}`} viewBox="0 0 24 24">
    <polyline points="9 14 4 9 9 4" />
    <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
  </svg>
)

export const IconCheckSingle: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''} msg-check-icon`} viewBox="0 0 24 24">
    <polyline points="20 6 9 17 4 12" />
  </svg>
)

export const IconCheckDouble: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''} msg-check-icon`} viewBox="0 0 24 24">
    <polyline points="17 8 10 15 7 12" />
    <polyline points="21 8 14 15 11 12" />
  </svg>
)

export const IconEye: Component<IconProps> = (props) => (
  <svg class={`${sizeClass(props.size)} ${props.class || ''} msg-status-read`} viewBox="0 0 24 24">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
)

export const iconProps = (): JSX.HTMLAttributes<SVGSVGElement> => ({})
