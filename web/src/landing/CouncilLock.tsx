import { Written } from '../motion/Written'
import { useState } from 'react'
import { KeyIcon } from '@phosphor-icons/react/dist/csr/Key'
import { cn } from '../lib/utils'
import { Button } from '../ui/Button'

const MEMBERS = [1, 2, 3]
const ROUNDS = [
  { name: 'Round 5', title: 'The lock is announced', text: 'Everyone can see that a lock is coming. The amount stays encrypted.' },
  { name: 'Round 6', title: 'Everyone has time to leave', text: 'Ask by the end of this round, and this lock cannot lower your share.' },
  { name: 'Round 7', title: 'The lock may start', text: 'Anyone can start it. It cannot take cash below a quarter of what the fund owes. If nobody starts it in time, it lapses. When its term ends, anyone can return the money to cash.' },
]

type Vote = { suggestedBy?: number; agreedBy?: number; refused?: boolean }

/** What a member's button does next, by the same rule as `approveLock` in Council.sol. */
function press({ suggestedBy, agreedBy }: Vote, member: number): Vote {
  if (suggestedBy === undefined) return { suggestedBy: member }
  if (agreedBy !== undefined) return { suggestedBy, agreedBy }
  return member === suggestedBy ? { suggestedBy, refused: true } : { suggestedBy, agreedBy: member }
}

function statusOf({ suggestedBy, agreedBy, refused }: Vote): string {
  if (agreedBy !== undefined) return `Members ${suggestedBy} and ${agreedBy} agree. The lock is announced, and two rounds have to pass before it can start.`
  if (refused) return `Refused. Member ${suggestedBy} suggested it, so somebody else has to agree.`
  if (suggestedBy !== undefined) return `Member ${suggestedBy} suggested an amount. Only the three members can read it. Now a second one has to agree.`
  return 'Nothing is planned. Pick a member to suggest a lock.'
}

function labelOf({ suggestedBy, agreedBy }: Vote, member: number): string {
  if (member === suggestedBy) return agreedBy === undefined ? 'Agree alone' : 'Suggested it'
  if (member === agreedBy) return 'Agreed'
  if (agreedBy !== undefined) return 'Not needed'
  return suggestedBy === undefined ? 'Suggest a lock' : 'Agree'
}

/** The council's one power, to try out. Nothing here touches the chain. */
export function CouncilLock() {
  const [vote, setVote] = useState<Vote>({})
  const announced = vote.agreedBy !== undefined
  return (
    <section id="council" aria-labelledby="council-title" className="scroll-mt-20 px-3 sm:px-5">
      <div className="on-dark rounded-[1.75rem] bg-night text-paper">
        <div className="mx-auto max-w-[84rem] px-5 py-14 sm:px-10 md:py-20">
          <h2 id="council-title" className="title max-w-[18ch]"><Written>One member can't lock your money</Written></h2>
          <Written as="p" className="mt-5 max-w-[62ch] text-lg leading-relaxed">
            Three people form the council. All it can do with the fund's money is lock cash for a fixed time, and that takes two of
            them and two rounds of notice. Try it.
          </Written>
          <div role="group" aria-label="The three council members" className="mt-10 grid gap-3 sm:grid-cols-3">
            {MEMBERS.map((member) => {
              const signed = member === vote.suggestedBy || member === vote.agreedBy
              return (
                <button
                  key={member}
                  type="button"
                  aria-disabled={announced}
                  onClick={() => setVote(press(vote, member))}
                  className={cn(
                    'press flex min-h-24 items-center gap-4 rounded-2xl px-5 py-4 text-left transition-[background-color,color,transform] duration-200 ease-(--ease-out)',
                    signed ? 'bg-sky text-ink' : 'bg-deep text-paper',
                    announced ? 'cursor-default' : 'cursor-pointer',
                  )}
                >
                  <KeyIcon
                    aria-hidden="true"
                    weight={signed ? 'fill' : 'regular'}
                    className={cn('size-9 shrink-0 transition-transform duration-300 ease-(--ease-out) motion-reduce:transition-none', signed && 'rotate-90')}
                  />
                  <span>
                    <span className="block">Member {member}</span>
                    <span className="block text-xl font-semibold tracking-tight">{labelOf(vote, member)}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <div className="mt-6 flex min-h-20 flex-wrap items-center justify-between gap-4">
            <p role="status" className="max-w-[58ch] text-lg font-medium">{statusOf(vote)}</p>
            {vote.suggestedBy !== undefined && <Button look="light" onClick={() => setVote({})}>Start over</Button>}
          </div>
          <ol className="mt-8 grid gap-x-6 gap-y-8 md:grid-cols-3">
            {ROUNDS.map(({ name, title, text }, i) => (
              <li key={name}>
                <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-deep">
                  <span
                    className={cn('block h-full origin-left rounded-full bg-sky transition-transform duration-400 ease-(--ease-out) motion-reduce:transition-none', announced ? 'scale-x-100' : 'scale-x-0')}
                    style={{ transitionDelay: announced ? `${i * 350}ms` : '0ms' }}
                  />
                </span>
                <h3 className="mt-4 text-xl font-semibold tracking-tight">{name}. {title}</h3>
                <Written as="p" className="mt-1.5 max-w-[40ch] leading-relaxed">{text}</Written>
              </li>
            ))}
          </ol>
          <p className="mt-10 max-w-[66ch] text-paper/85">
            This is an example and sends nothing. On testnet one person holds all three keys, so it shows that the rule works, not
            that the power is spread.
          </p>
        </div>
      </div>
    </section>
  )
}
