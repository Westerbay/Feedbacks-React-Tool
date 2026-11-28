const paths = {
  bubble: 'M12 3a9 9 0 0 1 0 18H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 9-9Z',
  close: 'm7 7 10 10M17 7 7 17',
  send: 'm6 12 4 4 8-8',
  pending: 'M12 6v6l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z',
  reply: 'M11 19H5a1 1 0 0 1-1-1v-6a8 8 0 1 1 16 0m-4 6h6m-3-3v6',
}

export function WidgetIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={paths[name]} fill={name === 'bubble' ? 'var(--rfw-bubble)' : undefined} />
    </svg>
  )
}
