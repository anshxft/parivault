import { PauseIcon } from '@phosphor-icons/react/dist/csr/Pause'
import { PlayIcon } from '@phosphor-icons/react/dist/csr/Play'
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise'
import type { Result } from '../sim/simulate'
import { Button } from '../ui/Button'
import { dollars, tell, type StoryStep } from './steps'
import type { usePlayer } from './usePlayer'

export function Player({ result, player }: { result: Result; player: ReturnType<typeof usePlayer> }) {
  const { at, last, playing, step, toggle, goTo } = player
  const Icon = playing ? PauseIcon : at === last ? ArrowCounterClockwiseIcon : PlayIcon
  return (
    <div>
      <p role="status" className="min-h-[4.5rem] max-w-[60ch] text-xl leading-snug font-semibold sm:min-h-14 sm:text-2xl">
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
          aria-valuetext={tell(result, step)}
          onChange={(event) => goTo(Number(event.target.value))}
          className="h-11 w-full cursor-pointer accent-emerald"
        />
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
    { name: 'Paid out', value: all - frame.cash - frame.locked, look: 'bg-emerald' },
    { name: 'Cash', value: frame.cash + back, look: 'bg-sage' },
    { name: 'Locked', value: frame.locked - back, look: 'bg-ink' },
  ]
  return (
    <div className="mt-6">
      <div className="flex h-7 gap-0.5 overflow-hidden rounded-md" aria-hidden="true">
        {parts.map(({ name, value, look }) => (
          <span key={name} className={`${look} transition-[flex-grow] duration-500 ease-(--ease-out) motion-reduce:transition-none`} style={{ flexGrow: value / all, flexBasis: 0 }} />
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
