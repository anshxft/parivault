import { useState } from 'react'
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { CopyIcon } from '@phosphor-icons/react/dist/csr/Copy'

const SAID_MS = 2_000

/** Copies a long value, and says whether that worked. */
export function Copy({ value, what }: { value: string; what: string }) {
  const [said, setSaid] = useState<'copied' | 'failed'>()
  const copy = () => {
    navigator.clipboard.writeText(value).then(() => setSaid('copied'), () => setSaid('failed'))
    window.setTimeout(() => setSaid(undefined), SAID_MS)
  }
  const text = said && (said === 'copied' ? 'Copied' : 'Copying is blocked')
  const Icon = said === 'copied' ? CheckIcon : CopyIcon
  return (
    <>
      <button type="button" onClick={copy} aria-label={`Copy ${what}`} className="press inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-2 align-middle font-semibold">
        <Icon aria-hidden="true" weight="bold" />
        {text ?? 'Copy'}
      </button>
      <span role="status" className="sr-only">{text}</span>
    </>
  )
}
