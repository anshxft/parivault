import { useAccount, useDisconnect } from 'wagmi'
import type { Address } from 'viem'
import { CHAIN_ID, IS_DEPLOYED } from './config'
import { explain } from './fund/errors'
import { useChainNow, useFund, useHolder, type FundState } from './fund/useFund'
import { useLedger, type Ledger } from './fund/useLedger'
import { useReadiness } from './fund/useReadiness'
import { useWarmEncryption } from './fund/useWarmEncryption'
import { CouncilDesk } from './ui/CouncilDesk'
import { RecentTransactions } from './ui/RecentTransactions'
import { History } from './ui/History'
import { Holdings } from './ui/Holdings'
import { MoveForm } from './ui/MoveForm'
import { RoundHeader } from './ui/RoundHeader'
import { FundTop, GoToConnect } from './ui/FundTop'
import { AFTER } from './lib/places'
import { blockState } from './proof/status'
import { SiteFooter } from './ui/SiteFooter'
import { SiteNav } from './ui/SiteNav'
import { Waiting } from './ui/Waiting'
import { WalletSteps } from './ui/WalletSteps'
import { Welcome } from './ui/Welcome'

export function App() {
  const { address, chainId } = useAccount()
  const { state, error, refresh } = useFund()
  const { now, behind } = useChainNow()
  const { ledger, error: ledgerError, refresh: refreshLedger } = useLedger(state?.round)
  const canWrite = address !== undefined && chainId === CHAIN_ID
  const refreshAll = async () => {
    await Promise.all([refresh(), refreshLedger()])
  }

  return (
    <div className="min-h-dvh">
      <SiteNav action={address ? <WalletButton address={address} /> : <GoToConnect />} />
      {state ? (
        <RoundHeader state={state} now={now} canWrite={canWrite} onChange={refreshAll} />
      ) : (
        <FundTop
          bolts={0}
          action={IS_DEPLOYED && error && (
            <button type="button" className="mt-4 min-h-11 self-start rounded-full bg-paper px-5 font-semibold text-ink"
              onClick={() => void refresh()}>Retry fund data</button>
          )}
        >
          {!IS_DEPLOYED
            ? 'No fund address is set for this build. Add VITE_FUND_ADDRESS and rebuild.'
            : error
              ? `The fund could not be read. ${explain(error)}`
              : 'Reading the fund…'}
        </FundTop>
      )}
      <main tabIndex={-1} className="mx-auto max-w-7xl px-5 py-16 sm:px-8 md:py-24">
        {state && error && (
          <p role="status" className="mb-6 font-medium text-alert">
            The fund could not refresh. Check the round before making a move.{' '}
            <button type="button" className="min-h-11 underline" onClick={() => void refresh()}>Retry fund data</button>
          </p>
        )}
        {state && !error && blockState(behind) === 'stale' && (
          <p role="status" className="mb-6 max-w-[70ch] font-medium text-alert">
            By the clock of this device, the newest block here is not from the last minute. The round and its timer may be out of date.{' '}
            <button type="button" className="min-h-11 underline" onClick={() => void refreshAll()}>Read the fund again</button>
          </p>
        )}
        {/* Its key is not the one of the desk below. With the same key twice, React left a new copy behind on every redraw. */}
        {canWrite && <RecentTransactions key={`sent-${address}`} account={address} />}
        {canWrite ? (
          state && <Desk key={address} account={address} state={state} ledger={ledger} now={now} refreshFund={refreshAll} />
        ) : (
          <Welcome connected={address !== undefined} />
        )}
        {state && !ledger && ledgerError && (
          <p role="status" className="mt-16 max-w-[70ch] font-medium text-alert">
            The closed rounds and locks could not be read. {explain(ledgerError)}{' '}
            <button type="button" className="min-h-11 underline" onClick={() => void refreshLedger()}>Read them again</button>
          </p>
        )}
        {state && ledger && <History ledger={ledger} problem={ledgerError ? explain(ledgerError) : undefined} round={state.round} roundLength={state.roundLength} minCrowd={state.minCrowd} now={now} canWrite={canWrite} onChange={refreshAll} />}
      </main>
      <SiteFooter next={AFTER.fund} />
    </div>
  )
}

function WalletButton({ address }: { address: Address }) {
  const { disconnect } = useDisconnect()
  return (
    <button
      type="button"
      onClick={() => disconnect()}
      className="min-h-11 cursor-pointer rounded-full border border-current/40 px-4 font-semibold transition-colors hover:border-current"
      aria-label={`Disconnect wallet ${address}`}
    >
      {address.slice(0, 6)}…{address.slice(-4)}
      <span className="hidden font-normal sm:inline">, disconnect</span>
    </button>
  )
}

type DeskProps = { account: Address; state: FundState; ledger: Ledger | undefined; now: number | undefined; refreshFund: () => Promise<void> }

function Desk({ account, state, ledger, now, refreshFund }: DeskProps) {
  useWarmEncryption(account)
  const ready = useReadiness(account)
  const holder = useHolder(account, state.round)
  const refresh = async () => {
    await Promise.all([refreshFund(), ready.refresh(), holder.refresh()])
  }
  const closesIn = now === undefined ? 0 : state.startedAt + state.roundLength - now
  const over = closesIn <= 0 && now !== undefined && state.crowd > 0
  const readError = ready.error ?? holder.error
  if (!ready.loaded || !holder.loaded) {
    return (
      readError ? (
        <div role="status" className="text-lg">
          <p>{explain(readError)}</p>
          <button type="button" className="min-h-11 underline" onClick={refresh}>Retry wallet and position</button>
        </div>
      ) : <Waiting rows={4}>{ready.loaded ? 'Reading your position…' : 'Reading your wallet…'}</Waiting>
    )
  }
  return (
    <>
      {readError && (
        <p role="status" className="mb-4 font-medium text-alert">
          Refresh failed. These are your last known balances.{' '}
          <button type="button" className="min-h-11 underline" onClick={refresh}>Refresh balances</button>
        </p>
      )}
      <p className="mb-8 text-xl"><span className="font-semibold">Next:</span> {nextStep({ isSetUp: ready.complete, payoutReady: holder.payoutReady, moved: holder.movedThisRound, over })}</p>
      <div className="grid gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="rounded-[1.75rem] bg-white p-6 sm:p-9">
          {ready.complete ? <MoveForm over={over} others={holder.othersMoved} minCrowd={state.minCrowd} onMoved={refresh} /> : <WalletSteps ready={ready} />}
        </div>
        <Holdings holder={holder} walletHandle={ready.walletHandle} closesIn={now === undefined ? undefined : closesIn} onChange={refresh} />
      </div>
      {ledger && (
        <CouncilDesk council={ledger.manager} account={account} round={state.round} lastRound={ledger.rounds?.[0]} minCrowd={state.minCrowd} now={now} onChange={refresh} />
      )}
    </>
  )
}

type Standing = { isSetUp: boolean; payoutReady: boolean; moved: boolean; over: boolean }

function nextStep({ isSetUp, payoutReady, moved, over }: Standing): string {
  if (payoutReady) return 'collect your payout. Your round has closed, so you can do it now.'
  if (!isSetUp) return 'finish setting up your wallet.'
  if (over) return 'close the round above. Its time is up, and it takes no more moves.'
  if (moved) return 'wait for the round to close. You can still add to your move.'
  return 'make a move, or stay and do nothing.'
}
