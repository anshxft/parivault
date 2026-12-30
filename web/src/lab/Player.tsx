import { PauseIcon } from '@phosphor-icons/react/dist/csr/Pause'
import { PlayIcon } from '@phosphor-icons/react/dist/csr/Play'
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise'
import type { Result } from '../sim/simulate'
import { cn } from '../lib/utils'
import { Button } from '../ui/Button'
import { dollars, tell, type StoryStep } from './steps'
import type { usePlayer } from './usePlayer'

export function Player({ result, player }: { result: Result; player: ReturnType<typeof usePlayer> }) {
  const { at, last, playing, step, toggle, goTo, story } = player
  const Icon = playing ? PauseIcon : at === last ? ArrowCounterClockwiseIcon : PlayIcon
  return (
    <div>
      <p role="status" aria-live={playing ? 'off' : 'polite'} className="min-h-[4.5rem] max-w-[60ch] text-xl leading-snug font-semibold sm:min-h-14 sm:text-2xl">
        {tell(result, step)}
      </p>
      <div className="mt-4 flex items-center gap-4">
        <Button onClick={toggle} className="flex shrink-0 items-center gap-2">
          <Icon aria-hidden="true" weight="fill" />
          {playing ? 'Pause' : at === last ? 'Play again' : 'Play'}
        </Button>
        <input
          type="range"
          min={0}
          max={last}
          value={at}
          aria-label="Step of the story"
          aria-valuetext={`${at + 1} of ${last + 1}`}
          onChange={(event) => goTo(Number(event.target.value))}
          className="h-11 w-full cursor-pointer accent-cobalt"
        />
      </div>
      <div role="group" aria-label="Jump to a settlement" className="mt-4 flex flex-wrap gap-1">
        {story.map(({ stage, round }, i) => {
          if (stage !== 'opens' && stage !== 'closes') return null
          const maturity = stage === 'closes' && result.rounds[round]!.unlocked && result.start.locked > 0
          return (
            <button key={i} type="button" onClick={() => goTo(i)} aria-pressed={at === i}
              className={cn(
                'min-h-11 rounded-lg border px-3 text-[0.95rem] font-semibold hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-paper',
                i < at ? 'border-transparent bg-sky' : 'border-ink/25',
              )}>
              {i === 0 ? 'Start' : `Round ${round + 1}`}{maturity && ', lock returns'}
            </button>
          )
        })}
      </div>
      <MoneyBar result={result} step={step} />
    </div>
  )
}

/** Where all the money is right now. In all three funds nearly the same: they differ in who gets it. */
function MoneyBar({ result, step }: { result: Result; step: StoryStep }) {
  const frame = step.closed > 0 ? result.rounds[step.closed - 1]!.frames.shared : result.start
  const all = result.start.cash + result.start.locked
  const back = step.stage === 'unlocks' || (step.stage === 'asks' && result.rounds[step.round]!.unlocked) ? frame.locked : 0
  const parts = [
    { name: 'Allocated to payouts so far', value: all - frame.cash - frame.locked, look: 'bg-cobalt' },
    { name: 'Cash', value: frame.cash + back, look: 'bg-sky' },
    { name: 'Locked', value: frame.locked - back, look: 'bg-ink' },
  ]
  return (
    <div className="mt-6">
      <p className="mb-2 font-semibold tabular-nums">Parivault opens with {dollars(all)} simulated USDC</p>
      <div className="flex h-7 gap-0.5 overflow-hidden rounded-md" aria-hidden="true">
        {parts.map(({ name, value, look }) => (
          <span key={name} className={`${look} transition-[flex-grow] duration-400 ease-(--ease-out) motion-reduce:transition-none`} style={{ flexGrow: value / all, flexBasis: 0 }} />
        ))}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-1">
        {parts.map(({ name, value, look }) => (
          <div key={name} className="flex items-center gap-2">
            <dt className="flex items-center gap-2">
              <span aria-hidden="true" className={`size-3 rounded-sm ${look}`} />
              {name}
            </dt>
            <dd className="font-semibold">{dollars(value)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
