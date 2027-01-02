import { useRef, useState, type ReactNode } from 'react'
import { gsap, STAGE, useScrollScene, type Build } from '../motion/scroll'
import { Written } from '../motion/Written'
import { DotNumber } from '../ui/DotNumber'
import { Clip, type ClipName } from '../ui/Clip'
import { Hidden } from '../ui/Hidden'
import { SightTable, type SightRow } from '../ui/SightTable'
import { ChainRecord, MoveControls } from './ChainView'
import { useChainMove } from './useChainMove'

const VIEWERS = ['You', 'Council', 'Everyone']
const ROWS: SightRow[] = [
  { what: 'What you asked for', cells: ['100.00', null, null] },
  { what: 'Which way you moved', cells: ['Out', null, null] },
  { what: "The round's total", cells: ['Later', 'At close', 'Later'] },
  { what: 'That your wallet moved', cells: ['Public', 'Public', 'Public'] },
]

/** Four things the encryption gives you. Each card slides over the last and leaves its edge showing. */
export function CardStack() {
  const root = useRef<HTMLElement>(null)
  useScrollScene(root, STAGE, sinkCards)
  const chain = useChainMove()
  return (
    <section ref={root} aria-labelledby="sealed" className="from-sky px-[max(0.75rem,calc(50%-40rem))] pt-28 pb-24 sm:px-[max(2rem,calc(50%-40rem))] md:pt-40 md:pb-32">
      <h2 id="sealed" className="title mx-auto max-w-[16ch] text-center">
        <Written>Private to you, provable to everyone</Written>
      </h2>
      <ol className="mt-14 grid gap-5 stage:mt-16 stage:gap-10">
        <Card
          index={0}
          clip="slot"
          title="Change your move. The chain can't tell."
          text="Every move sends two amounts, a deposit and a withdrawal. One is usually zero, and your browser encrypts both."
          under={<ChainRecord sealed={chain.sealed} />}
        >
          <MoveControls {...chain} />
        </Card>
        <Card
          index={1}
          clip="glass"
          title="Even the council can't read your amounts"
          text="After closing, members can read eligible totals to plan liquidity. They cannot decrypt individual requests."
        >
          <SightTable dense labelledBy="sealed" viewers={VIEWERS} rows={ROWS} />
        </Card>
        <Card
          index={2}
          clip="scale"
          title="Is there enough to cover every claim?"
          text="At each close the contract weighs what it holds against what it owes, both encrypted. Anyone can have the answer revealed, and only the answer."
        >
          <dl className="grid gap-y-3 text-lg">
            <Sum name="What the fund holds"><Hidden /></Sum>
            <Sum name="What the fund owes"><Hidden /></Sum>
            <Sum name="Illustrative result"><span className="display text-5xl text-bronze-deep">Yes</span></Sum>
          </dl>
        </Card>
        <CrowdCard index={3} />
      </ol>
    </section>
  )
}

const MIN_CROWD = 3
const AMOUNTS = [100, 250, 85, 400, 60, 320]

function CrowdCard({ index }: { index: number }) {
  const [leavers, setLeavers] = useState(2)
  const total = AMOUNTS.slice(0, leavers).reduce((sum, amount) => sum + amount, 0)
  const shown = leavers < MIN_CROWD ? 0 : total
  return (
    <Card
      index={index}
      clip="bolts"
      title="A crowd too small to hide in stays hidden"
      text="The requested total and the net allocation need three withdrawing wallets. The cash left needs three depositing ones. Below that they read zero."
    >
      <label className="block">
        <span className="flex items-baseline justify-between font-semibold">
          Wallets that withdraw <span className="text-2xl">{leavers}</span>
        </span>
        <input type="range" min={0} max={AMOUNTS.length} value={leavers} onChange={(event) => setLeavers(Number(event.target.value))} className="mt-1 h-11 w-full cursor-pointer accent-bronze" />
      </label>
      <p className="mt-4 text-lg">The requested total everyone sees</p>
      <p className="mt-3 flex items-end gap-4 text-bronze-deep">
        <DotNumber value={shown} /> <span className="font-mono text-ink">USDC</span>
      </p>
      <p role="status" className="mt-3 min-h-12 leading-snug">
        {leavers === 0 ? 'Nobody withdrew, so this zero is real. From outside it looks the same as a hidden total.'
          : leavers < MIN_CROWD ? 'This zero hides a total. It would give one person away.'
          : `${leavers} wallets withdrew, so the total can be published. It still names nobody.`}
      </p>
    </Card>
  )
}

type CardProps = { index: number; clip: ClipName; title: string; text: string; under?: ReactNode; children: ReactNode }

/** Words and proof on one side, a film of the vault on the other. `under` sits below the film. */
function Card({ index, clip, title, text, under, children }: CardProps) {
  return (
    <li data-card className="stage:sticky has-[:focus-visible]:z-10" style={{ top: `calc(5.75rem + ${index * 0.8}rem)` }}>
      <article data-card-face className="grid overflow-hidden rounded-[1.75rem] bg-white shadow-[0_24px_60px_-30px_rgb(16_37_47/0.35)] lg:grid-cols-[1.08fr_1fr] stage:h-[min(34rem,calc(100svh-9.5rem))]">
        <div className="flex min-w-0 flex-col gap-6 p-6 sm:p-9">
          <div>
            <h3 className="display max-w-[20ch] text-[clamp(1.6rem,2.5vw,2.25rem)] leading-[1.08]"><Written>{title}</Written></h3>
            <Written as="p" className="mt-3 max-w-[46ch] text-lg leading-snug">{text}</Written>
          </div>
          <div className="mt-auto">{children}</div>
        </div>
        <div className="flex min-h-0 min-w-0 flex-col bg-sky">
          <div className="aspect-[4/3] min-h-0 lg:aspect-auto lg:min-h-64 lg:flex-1 stage:min-h-0">
            <Clip name={clip} />
          </div>
          {under}
        </div>
      </article>
    </li>
  )
}

function Sum({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[1fr_8rem] items-center gap-4 border-b border-ink/12 pb-3 last:border-0 last:pb-0">
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  )
}

/** Each card steps back a little for every card that lands on it. */
const sinkCards: Build = (_, find) => {
  const cards = find('[data-card]')
  const faces = find('[data-card-face]')
  faces.slice(0, -1).forEach((face, i) => {
    gsap.to(face, {
      scale: 1 - (cards.length - 1 - i) * 0.035,
      transformOrigin: '50% 0%',
      ease: 'none',
      scrollTrigger: { trigger: cards[i + 1], start: 'top bottom', endTrigger: cards[cards.length - 1], end: 'top 20%', scrub: true },
    })
  })
}
