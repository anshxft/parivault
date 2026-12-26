import type { ButtonHTMLAttributes } from 'react'
import { cn } from '../lib/utils'

const LOOKS = {
  primary: 'bg-cobalt text-paper hover:bg-deep',
  quiet: 'border border-ink/35 hover:border-ink',
  light: 'bg-paper text-ink hover:bg-white in-[.daylight]:bg-cobalt in-[.daylight]:hover:bg-white',
} as const

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { look?: keyof typeof LOOKS }

export function Button({ look = 'primary', className, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={cn(
        'press min-h-11 rounded-full px-5 py-2.5 text-[0.95rem] font-semibold transition-[background-color,border-color,transform] duration-160 ease-(--ease-out)',
        'cursor-pointer disabled:cursor-not-allowed disabled:opacity-45',
        LOOKS[look],
        className,
      )}
      {...rest}
    />
  )
}
