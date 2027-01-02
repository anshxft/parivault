import { Written } from '../motion/Written'
import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EyeIcon } from '@phosphor-icons/react/dist/csr/Eye'
import { LockSimpleIcon } from '@phosphor-icons/react/dist/csr/LockSimple'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'
import { EXPLORER, FUND, IS_DEPLOYED } from '../addresses'
import { cn } from '../lib/utils'
import { Button } from '../ui/Button'
import { Choice } from '../ui/Choice'
import { Hidden } from '../ui/Hidden'
import { PageTop } from '../ui/PageTop'
import { SightTable } from '../ui/SightTable'
import { AFTER } from '../lib/places'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { Glance } from './Glance'
import { FACTS, ROLES, sightOf, stateOf, tally, whoElse, type Fact, type Role } from './rules'
import { ACCESS_LIST, STRANGER, useProbes } from './useProbes'

const queries = new QueryClient()
const TOP: Record<Role, string> = {
  you: 'You can authorize decryption of your own position, request and payout.',
  other: 'Your access ends at your own position. This request belongs to another investor.',
  council: 'You can read a proposal. Two members must approve a lock. Neither can open another investor’s request.',
  public: 'The public record shows wallets, timing and encrypted references. Individual amounts stay hidden.',
}

/** One round through four pairs of eyes, and the live access list that enforces it. */
export default function PrivacyPage() {
  return (
    <QueryClientProvider client={queries}>
      <div className="min-h-dvh">
        <SiteNav />
        <Eyes />
        <main tabIndex={-1} className="mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-24">
          <Glance />
          <Openings />
          <LiveList />
          <section aria-labelledby="matrix" className="mt-24">
            <h2 id="matrix" className="title max-w-[18ch]"><Written>Everything at once</Written></h2>
            <p className="mt-5 max-w-[62ch] text-lg leading-relaxed">
              A dark bar means hidden. Reads zero means that the contract shows a zero in place of a number that would give
              somebody away.
            </p>
            <div className="mt-8">
              <SightTable
                dense
                labelledBy="matrix"
                viewers={ROLES.map(({ label }) => label)}
                rows={FACTS.map((fact) => ({ what: fact.what, cells: ROLES.map(({ value }) => sightOf(fact, value)) }))}
              />
            </div>
          </section>
          <Limits />
        </main>
        <SiteFooter next={AFTER.privacy} />
      </div>
    </QueryClientProvider>
  )
}

function Eyes() {
  const [role, setRole] = useState<Role>('public')
  const [tried, setTried] = useState<string>()
  const look = (next: Role) => {
    setRole(next)
    setTried(undefined)
  }
  return (
    <PageTop title="Look at one round as somebody else">
      <p className="mt-5 max-w-[56ch] text-lg leading-relaxed text-paper/90">
        A simulation: five wallets moved in this round. Choose a role and try to read a hidden field. All amounts are in test USDC.
      </p>
      <div className="mt-8 max-w-2xl">
        <Choice name="role" legend="Who you are" options={ROLES} value={role} onChange={look} look="dark" />
      </div>
      <div role="status" className="mt-5 grid items-end gap-x-12 gap-y-4 md:grid-cols-[1fr_auto]">
        <p className="max-w-[62ch] text-lg font-medium">{TOP[role]}</p>
        <Tally role={role} />
      </div>
      <ul className="mt-6 divide-y divide-paper/15 border-t border-paper/15">
        {FACTS.map((fact) => (
          <Line key={fact.what} fact={fact} role={role} open={tried === fact.what} onTry={() => setTried(tried === fact.what ? undefined : fact.what)} />
        ))}
      </ul>
    </PageTop>
  )
}

/** How much of the round is open to this pair of eyes. It changes at once when you become somebody else. */
function Tally({ role }: { role: Role }) {
  const { now, later, never } = tally(role)
  return (
    <dl className="flex gap-8">
      {[['Open now', now], ['Opens later', later], ['Stays hidden', never]].map(([when, count]) => (
        <div key={when}>
          <dt className="text-paper/85">{when}</dt>
          <dd key={count} className="settle-in display text-4xl leading-none">{count}</dd>
        </div>
      ))}
    </dl>
  )
}

function Line({ fact, role, open, onTry }: { fact: Fact; role: Role; open: boolean; onTry: () => void }) {
  const mayRead = fact.readers.includes(role)
  const note = fact.when?.[role]
  return (
    <li className="grid items-center gap-x-8 gap-y-2 py-3.5 md:grid-cols-[1.25fr_1fr_auto]">
      <p>
        {fact.what}
        <span className="mt-0.5 block text-[0.95rem] font-semibold text-bronze-deep">{stateOf(fact, role)}</span>
      </p>
      <p className="font-semibold">
        {mayRead ? fact.value : <Hidden />}
        {mayRead && note && <span className="block text-[0.95rem] font-normal text-paper/80">{note}</span>}
      </p>
      <div className="md:w-36 md:text-right">
        {!mayRead && <Button aria-expanded={open} look="light" className="min-h-11" onClick={onTry} aria-label={`${open ? "Close" : "Try to read it"}: ${fact.what}`}>{open ? 'Close' : 'Try to read it'}</Button>}
      </div>
      {!mayRead && open && (
        <div role="status" className="rounded-2xl bg-deep p-4 md:col-span-3">
          <p className="flex items-center gap-2 font-semibold"><LockSimpleIcon aria-hidden="true" weight="bold" /> {fact.masked ? 'You get zero, and it is not the real total' : 'Refused'}</p>
          <p className="mt-1 max-w-[70ch] text-paper/90">{fact.why} {note}</p>
          <p className="mt-1 max-w-[70ch] font-medium">{whoElse(fact)}</p>
          <p className="mt-2 text-[0.95rem] break-words text-paper/80">Checked by the contract test {fact.test}</p>
        </div>
      )}
    </li>
  )
}

const OPENINGS = [
  { title: 'Before the close', points: ['Everyone sees which wallets moved, and when.', 'You can read your own amounts. The council can read the locks its members suggest.'] },
  { title: 'At the close', points: ['Anyone can have one answer opened: whether the fund holds what it owes.', 'Anyone can also open the round’s totals to the three council members, and only to them.'] },
  { title: 'After the delay', points: ['Anyone can publish what was requested and the net allocation, if at least three wallets moved.', 'The council cannot stop it. On testnet the delay is 30 minutes.'] },
  { title: 'Never opened', points: ['A single request, payout or position.', 'Which way somebody moved, the cash of the open round, and how much was really locked.', 'When almost nobody moves, the council can still work some of this out from the cash left after two closes.'] },
]
const WORDS = [
  { word: 'Moved', means: 'The wallet sent something to the fund in this round. Its address and the time are public. The direction and the amount are not.' },
  { word: 'Deposited', means: 'The move put money in. The cash left after a close reads zero unless at least three wallets did.' },
  { word: 'Withdrew', means: 'The move asked for money. The requested total and the net allocation read zero unless at least three wallets did.' },
  { word: 'Hidden', means: 'There is a number, and you may not read it. Asking Zama for it is refused.' },
  { word: 'Reads zero', means: 'The contract put zero there because too few people took part. The real total stays unknown. It does not mean that nobody withdrew.' },
  { word: 'Sent a blank', means: 'The move was zero both ways. It counts as moved, and not as company for a deposit or a withdrawal.' },
]

/** The same round in the order of time, and the words that are easy to mix up. */
function Openings() {
  return (
    <section aria-labelledby="openings" className="mb-24">
      <h2 id="openings" className="title max-w-[18ch]"><Written>What opens, and when</Written></h2>
      <ol className="mt-10 grid gap-x-8 gap-y-8 md:grid-cols-2 lg:grid-cols-4">
        {OPENINGS.map(({ title, points }, i) => (
          <li key={title} className={cn('border-t-4 pt-4', i === OPENINGS.length - 1 ? 'border-ink' : 'border-bronze')}>
            <h3 className="text-xl font-semibold">{title}</h3>
            {points.map((point) => <p key={point} className="mt-2 max-w-[38ch] leading-relaxed">{point}</p>)}
          </li>
        ))}
      </ol>
      <dl className="mt-14 grid gap-x-16 gap-y-5 md:grid-cols-2">
        {WORDS.map(({ word, means }) => (
          <div key={word} className="border-t border-ink/20 pt-3">
            <dt className="font-semibold">{word}</dt>
            <dd className="mt-1 max-w-[54ch] leading-relaxed">{means}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** The invented round above shows the rules. This is the real chain answering about the real fund. */
function LiveList() {
  const { data, isError, isFetching, refetch } = useProbes()
  if (!IS_DEPLOYED) return null
  const surprise = data?.probes.some(({ allowed, expected }) => allowed !== expected)
  return (
    <section aria-labelledby="live" className="grid gap-x-16 gap-y-10 md:grid-cols-2">
      <div>
        <h2 id="live" className="title max-w-[14ch]"><Written>Now the real fund</Written></h2>
        <p className="mt-5 max-w-[52ch] text-lg leading-relaxed">
          Inspect the handle that points to the encrypted cash balance. Your browser checks Zama’s access list at one block on BNB testnet. No wallet, signature or decryption is needed.
        </p>
        <a href={`${EXPLORER}/address/${ACCESS_LIST}#readProxyContract`} className="mt-3 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          Ask the list yourself
        </a>
      </div>
      <div role="status" className="rounded-[1.75rem] bg-white p-6 sm:p-9">
        {data ? (
          <>
            <p className="text-ink/80">Ciphertext handle at <a className="underline" href={`${EXPLORER}/block/${data.block}`}>block {data.block.toLocaleString('en-US')}</a></p>
            <p className="mt-1 font-mono text-[0.95rem] break-all">{data.handle}</p>
            <h3 className="mt-7 font-semibold">Who has access?</h3>
            <ul className="mt-2 divide-y divide-ink/15">
              {data.probes.map(({ who, allowed, expected }) => (
                <li key={who} className={cn('flex items-center justify-between gap-6 py-3', allowed !== expected && 'text-alert')}>
                  <span>{who}</span>
                  <span className="flex shrink-0 items-center gap-2 font-semibold">
                    {allowed ? <EyeIcon aria-hidden="true" weight="bold" /> : <LockSimpleIcon aria-hidden="true" weight="bold" />}
                    {allowed ? 'Yes' : 'No'}
                  </span>
                </li>
              ))}
            </ul>
            <details className="mt-4">
              <summary className="cursor-pointer py-3 font-semibold">Reproduce this check</summary>
              <p>Read liquid() on the fund. Pass its handle and each address to persistAllowed to check permission for computation. Only isAllowedForDecryption tests public decryption.</p>
              <dl className="mt-3 space-y-2">
                {Object.entries({ Fund: FUND, Council: data.council, Stranger: STRANGER }).map(([role, address]) => (
                  <div key={role}><dt className="font-medium">{role}</dt>
                    <dd><a className="font-mono text-[0.95rem] break-all underline" href={`${EXPLORER}/address/${address}#readContract`}>{address}</a></dd>
                  </div>
                ))}
              </dl>
            </details>
            {isError && <p className="text-alert">Refresh failed. Showing the previous block.</p>}
            <Button look="quiet" className="mt-3" disabled={isFetching} onClick={() => void refetch()}>{isFetching ? 'Checking…' : 'Check another block'}</Button>
            {surprise && <p className="mt-4 flex gap-2 font-semibold text-alert"><WarningIcon aria-hidden="true" className="mt-1 shrink-0" /> This is not what we expect. Please tell us on GitHub.</p>}
          </>
        ) : isError && !isFetching ? (
          <>
            <p className="text-lg">The BNB testnet endpoint did not answer.</p>
            <Button className="mt-3" onClick={() => void refetch()}>Ask again</Button>
          </>
        ) : (
          <p className="text-lg text-ink/80">Asking BNB testnet…</p>
        )}
      </div>
    </section>
  )
}

function Limits() {
  return (
    <section aria-labelledby="leaks" className="mt-24">
      <h2 id="leaks" className="title max-w-[16ch]"><Written>What still shows</Written></h2>
      <ul className="mt-6 grid max-w-[64ch] list-disc gap-3 pl-5 text-lg leading-relaxed marker:text-bronze">
        <li>Your address and the time of each move. If your wallet has your name on it, people know that you did something.</li>
        <li>Whoever withdraws even a little learns the share that was paid, and so whether that round was short.</li>
        <li>In a quiet round, someone with a very large position can work out a single deposit made beside theirs.</li>
        <li>One person can control several wallets and infer another investor’s amount from a published total.</li>
        <li>Zama's service holds the keys, split among several operators. If enough of them worked together they could read everything.</li>
      </ul>
    </section>
  )
}
