import { useEffect, type RefObject } from 'react'

export function usePageMotion(page: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (!page.current || preference.matches || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        observer.unobserve(entry.target)
        if (!preference.matches) entry.target.classList.add('arrived')
      }
    }, { threshold: 0.15 })
    const parts = page.current.querySelectorAll('.hero h1, .hero-bottom > *, .stage-image, .viewer-controls > *, .form-intro > *, .scenario-form > section, .notes-intro > *, .example-figure, .integration-grid > div, .footer > a')
    parts.forEach((part) => observer.observe(part))
    return () => observer.disconnect()
  }, [page])
}
