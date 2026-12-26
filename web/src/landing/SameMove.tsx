import { Written } from '../motion/Written'
import { vaultFile } from '../vault/file'
import { Disc } from './Hero'

const STATEMENT =
  'Visible withdrawals can fuel a run. Encryption hides the amounts. Settling requests together removes the advantage of being first in a round.'
const MOVES = [
  { text: '+400', color: 'bg-sky rounded-full' },
  { text: '−1,200', color: 'bg-white' },
  { text: '+85', color: 'bg-dusk rounded-full' },
  { text: '0', color: 'bg-sky' },
  { text: '−250', color: 'bg-cobalt text-paper rounded-full' },
  { text: '+3,000', color: 'bg-white' },
  { text: '−60', color: 'bg-dusk rounded-full' },
  { text: '0', color: 'bg-ink text-paper' },
]
const RADIUS = 37 // percent of the ring's width

/** Eight different moves circle the logo, then turn over one by one into the same coin. */
export function SameMove() {
  return (
    <section data-track aria-labelledby="same-move" className="relative stage:h-[250svh]">
      <div data-stage className="mx-auto flex max-w-[90rem] flex-col px-5 pt-24 pb-24 sm:px-8 stage:sticky stage:top-0 stage:h-svh stage:pt-26 stage:pb-8">
        <p className="display text-[clamp(1.75rem,min(3.3vw,5.4svh),3.1rem)] leading-[1.12] stage:ml-[24%]">
          {STATEMENT.split(' ').map((word, i) => (
            <span key={i} data-word>
              {word}{' '}
            </span>
          ))}
        </p>
        <div className="mt-14 grid flex-1 items-center gap-x-16 gap-y-12 lg:grid-cols-[1.25fr_1fr] stage:mt-4">
          <div className="relative mx-auto aspect-square w-[min(100%,24rem,56svh)] stage:mr-[4%] stage:w-[min(33rem,56svh)]">
            <div data-ring aria-hidden="true" className="absolute inset-0">
              {MOVES.map(({ text, color }, i) => {
                const angle = (i / MOVES.length) * Math.PI * 2
                return (
                  <div
                    key={i}
                    className="absolute size-[19%] -translate-1/2 perspective-[600px]"
                    style={{ left: `${50 + RADIUS * Math.sin(angle)}%`, top: `${50 - RADIUS * Math.cos(angle)}%`, rotate: `${(i * 47) % 30 - 15}deg` }}
                  >
                    <div data-move className="relative size-full transform-3d motion-reduce:rotate-y-180">
                      <span className={`absolute inset-0 grid place-items-center text-[clamp(0.8rem,1.3vw,1.15rem)] font-mono backface-hidden ${color}`}>{text}</span>
                      <img src={vaultFile('coin.webp')} alt="" className="absolute inset-0 size-full rotate-y-180 backface-hidden" />
                    </div>
                  </div>
                )
              })}
            </div>
            <div data-core className="absolute inset-[34%]">
              <div data-disc className="size-full">
                <Disc />
              </div>
            </div>
          </div>
          <div>
            <h2 id="same-move" className="title max-w-[14ch]">
              <Written>On chain, every move looks the same</Written>
            </h2>
            <Written as="p" className="mt-5 max-w-[42ch] text-lg leading-relaxed">
              A deposit, a withdrawal and a move of zero can't be told apart. Outsiders see that a wallet took part. They
              cannot see which way its money went, or how much.
            </Written>
          </div>
        </div>
      </div>
    </section>
  )
}
