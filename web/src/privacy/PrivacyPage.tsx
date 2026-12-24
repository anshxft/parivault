import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { EyeIcon } from '@phosphor-icons/react/dist/csr/Eye'
import { LockSimpleIcon } from '@phosphor-icons/react/dist/csr/LockSimple'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'
import { EXPLORER, IS_DEPLOYED } from '../addresses'
import { cn } from '../lib/utils'
import { Button } from '../ui/Button'
import { Choice } from '../ui/Choice'
import { Hidden } from '../ui/Hidden'
import { PageTop } from '../ui/PageTop'
import { SightTable } from '../ui/SightTable'
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { FACTS, ROLES, type Fact, type Role } from './rules'
import { ACCESS_LIST, useProbes } from './useProbes'

const queries = new QueryClient()
const TOP: Record<Role, string> = {
  you: 'You took part in this round.',
  other: 'You have money in the fund too, but this round was somebody else’s.',
  council: 'You are one of the three people who may lock the fund’s money.',
  public: 'You have a block explorer and too much time.',
}

/** One round through four pairs of eyes, and the live access list that enforces it. */
export default function PrivacyPage() {
  return (
    <QueryClientProvider client={queries}>
      <div className="graph min-h-dvh">
        <SiteNav />
        <Eyes />
        <main tabIndex={-1} className="mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-24">
          <LiveList />
          <section aria-labelledby="matrix" className="mt-24">
            <h2 id="matrix" className="title max-w-[18ch]">Everything at once</h2>
            <div className="mt-8">
              <SightTable
                dense
                labelledBy="matrix"
                viewers={ROLES.map(({ label }) => label)}
                rows={FACTS.map((fact) => ({ what: fact.what, cells: ROLES.map(({ value }) => (fact.readers.includes(value) ? 'Visible' : null)) }))}
              />
            </div>
          </section>
          <Limits />
        </main>
        <SiteFooter />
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
        Five wallets moved in this invented round. Choose who you are, then try to read what is blacked out. The rules are the
        contract's.
      </p>
      <div className="mt-8 max-w-2xl">
        <Choice name="role" legend="Who you are" options={ROLES} value={role} onChange={look} look="dark" />
      </div>
      <p className="mt-4 text-lg font-medium">{TOP[role]}</p>
      <ul className="mt-6 divide-y divide-paper/15 border-t border-paper/15">
        {FACTS.map((fact) => (
          <Line key={fact.what} fact={fact} role={role} open={tried === fact.what} onTry={() => setTried(fact.what)} />
        ))}
      </ul>
    </PageTop>
  )
}

function Line({ fact, role, open, onTry }: { fact: Fact; role: Role; open: boolean; onTry: () => void }) {
  const mayRead = fact.readers.includes(role)
  const note = fact.when?.[role]
  return (
    <li className="grid items-center gap-x-8 gap-y-2 py-3.5 md:grid-cols-[1.25fr_1fr_auto]">
      <p>{fact.what}</p>
      <p className="font-semibold">
        {mayRead ? fact.value : <Hidden />}
        {mayRead && note && <span className="block text-[0.95rem] font-normal text-paper/80">{note}</span>}
      </p>
      <div className="md:w-36 md:text-right">
        {!mayRead && !open && <Button look="light" className="min-h-11" onClick={onTry} aria-label={`Try to read: ${fact.what}`}>Try to read it</Button>}
      </div>
      {!mayRead && open && (
        <div role="status" className="rounded-2xl bg-pine p-4 md:col-span-3">
          <p className="flex items-center gap-2 font-semibold"><LockSimpleIcon aria-hidden="true" weight="bold" /> Refused</p>
          <p className="mt-1 max-w-[70ch] text-paper/90">{fact.why} {note}</p>
          <p className="mt-2 text-[0.95rem] break-words text-paper/80">Checked by the contract test {fact.test}</p>
        </div>
      )}
    </li>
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
        <h2 id="live" className="title max-w-[14ch]">Now the real fund</h2>
        <p className="mt-5 max-w-[52ch] text-lg leading-relaxed">
          This is the cash the live fund holds at this moment, as the chain stores it. Zama keeps a public list of who may
          decrypt each number. Your browser has just asked it, without a wallet.
        </p>
        <a href={`${EXPLORER}/address/${ACCESS_LIST}#readProxyContract`} className="mt-3 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
          Ask the list yourself
        </a>
      </div>
      <div role="status" className="rounded-[1.75rem] bg-white p-6 sm:p-9">
        {data ? (
          <>
            <p className="text-ink/80">Cash in the live fund, at block {data.block.toLocaleString('en-US')}</p>
            <p className="mt-1 font-medium break-all">{data.handle}</p>
            <h3 className="mt-7 font-semibold">May they decrypt it?</h3>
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
      <h2 id="leaks" className="title max-w-[16ch]">What still shows</h2>
      <ul className="mt-6 grid max-w-[64ch] list-disc gap-3 pl-5 text-lg leading-relaxed marker:text-emerald">
        <li>Your address and the time of each move. If your wallet has your name on it, people know that you did something.</li>
        <li>Whoever withdraws even a little learns the share that was paid, and so whether that round was short.</li>
        <li>In a quiet round, someone with a very large position can work out a single deposit made beside theirs.</li>
        <li>Zama's service holds the keys, split among several operators. If enough of them worked together they could read everything.</li>
      </ul>
    </section>
  )
}
