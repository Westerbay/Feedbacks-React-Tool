import type { ReactNode } from 'react'
import Prism, { type TokenStream } from 'prismjs'
import 'prismjs/components/prism-jsx'
import 'prismjs/components/prism-typescript'
import 'prismjs/components/prism-tsx'
import 'prismjs/components/prism-json'
import 'prismjs/themes/prism-tomorrow.css'

interface Props {
  language: 'tsx' | 'json'
  label: string
  children: string
}

function renderTokens(tokens: TokenStream, index = 0): ReactNode {
  if (typeof tokens === 'string') return tokens
  if (Array.isArray(tokens)) return tokens.map(renderTokens)
  const classes = ['token', tokens.type].concat(tokens.alias ?? []).join(' ')
  return <span key={index} className={classes}>{renderTokens(tokens.content)}</span>
}

export function CodeBlock({ language, label, children }: Props) {
  const tokens = Prism.tokenize(children, Prism.languages[language])
  return <pre tabIndex={0} aria-label={label}><code>{renderTokens(tokens)}</code></pre>
}
