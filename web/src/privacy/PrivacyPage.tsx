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
import { SiteFooter } from '../ui/SiteFooter'
import { SiteNav } from '../ui/SiteNav'
import { FACTS, ROLES, type Fact, type Role } from './rules'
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
        A simulation: five wallets moved in this round. Choose a role and try to read a hidden field. All amounts are in test USDC.
      </p>
      <div className="mt-8 max-w-2xl">
        <Choice name="role" legend="Who you are" options={ROLES} value={role} onChange={look} look="dark" />
      </div>
      <p role="status" className="mt-4 max-w-[62ch] text-lg font-medium">{TOP[role]}</p>
      <p className="mt-3 max-w-[70ch] leading-relaxed text-paper/85">
        At close, anyone can check solvency. A council member can then open the protected totals for the council.
        After the delay, anyone can publish them. Requests and payouts require three withdrawing wallets.
        Cash left requires three depositing wallets. Below each threshold the contract substitutes zero.
      </p>
      <ul className="mt-6 divide-y divide-paper/15 border-t border-paper/15">
        {FACTS.map((fact) => (
          <Line key={fact.what} fact={fact} role={role} open={tried === fact.what} onTry={() => setTried(tried === fact.what ? undefined : fact.what)} />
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
        {!mayRead && <Button aria-expanded={open} look="light" className="min-h-11" onClick={onTry} aria-label={`${open ? "Close" : "Try to read it"}: ${fact.what}`}>{open ? 'Close' : 'Try to read it'}</Button>}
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
            <p className="mt-1 font-medium break-all">{data.handle}</p>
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
                    <dd><a className="break-all underline" href={`${EXPLORER}/address/${address}#readContract`}>{address}</a></dd>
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
      <h2 id="leaks" className="title max-w-[16ch]">What still shows</h2>
      <ul className="mt-6 grid max-w-[64ch] list-disc gap-3 pl-5 text-lg leading-relaxed marker:text-emerald">
        <li>Your address and the time of each move. If your wallet has your name on it, people know that you did something.</li>
        <li>Whoever withdraws even a little learns the share that was paid, and so whether that round was short.</li>
        <li>In a quiet round, someone with a very large position can work out a single deposit made beside theirs.</li>
        <li>One person can control several wallets and infer another investor’s amount from a published total.</li>
        <li>Zama's service holds the keys, split among several operators. If enough of them worked together they could read everything.</li>
      </ul>
    </section>
  )
}
