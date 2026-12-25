import katex from 'katex'

function render(tex: string, display: boolean) {
  try {
    return katex.renderToString(tex, {
      throwOnError: false,
      displayMode: display,
      strict: 'ignore',
    })
  } catch {
    return tex
  }
}

export function MathText({ text, className }: { text: string; className?: string }) {
  const parts: { type: 'text' | 'inline' | 'block'; value: string }[] = []
  const pattern = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g
  let last = 0
  let match: RegExpExecArray | null
  while ((match = pattern.exec(text))) {
    if (match.index > last) parts.push({ type: 'text', value: text.slice(last, match.index) })
    if (match[1] != null) parts.push({ type: 'block', value: match[1] })
    else parts.push({ type: 'inline', value: match[2] ?? '' })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ type: 'text', value: text.slice(last) })

  return (
    <span className={className}>
      {parts.map((part, index) => {
        if (part.type === 'text') return <span key={index}>{part.value}</span>
        if (part.type === 'block') {
          return (
            <span
              key={index}
              className="math-block block"
              dangerouslySetInnerHTML={{ __html: render(part.value, true) }}
            />
          )
        }
        return (
          <span key={index} dangerouslySetInnerHTML={{ __html: render(part.value, false) }} />
        )
      })}
    </span>
  )
}

export function Formula({ latex }: { latex: string }) {
  return (
    <div
      className="math-block text-[1.05rem]"
      dangerouslySetInnerHTML={{ __html: render(latex, true) }}
    />
  )
}
