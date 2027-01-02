import type { ReactNode } from 'react'
import { useBlock } from 'wagmi'
import { CheckCircleIcon } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { CircleNotchIcon } from '@phosphor-icons/react/dist/csr/CircleNotch'
import { QuestionIcon } from '@phosphor-icons/react/dist/csr/Question'
import { WarningIcon } from '@phosphor-icons/react/dist/csr/Warning'
import { CHAIN_ID, EXPLORER, FUND, IS_DEPLOYED, REPO } from '../config'
import { useDeviceClock } from '../fund/useFund'
import type { Ledger, PastRound } from '../fund/useLedger'
import { cn } from '../lib/utils'
import { Copy } from '../ui/Copy'
import { blockState, keeperStatus, STATE_NAMES, type State } from './status'
import { useAnswer, useSourceMatch } from './useAnswers'
import { useKeeperVisit } from './useEvidence'

// Version labels are specific to the addresses recorded in docs/DEPLOYMENT.md.
const V3_FUND = '0x633a07ba296ae35699914a2fb9f289c1dffa3b83'
/** Checked against the chain by evidence/validate.mjs, from evidence/keeper-run.json. */
const KEEPER_JOB = '0x940b3cbb0bc7ff776da5da2f94ce696532c07864bfd02395a609ccdff8bc5bc0'
const timestamp = (ms: number) => new Date(ms).toISOString().replace('T', ' ').slice(0, 19) + ' UTC'

const ICONS = { loading: CircleNotchIcon, pending: ClockIcon, verified: CheckCircleIcon, unavailable: QuestionIcon, stale: WarningIcon, failed: WarningIcon }
const LINK = 'inline-block py-1.5 font-medium break-all underline underline-offset-4'

/** What the chain, Sourcify, Zama and the hosted keeper say right now. A check that has no answer says so. */
export function StatusList({ ledger, failed, minCrowd }: { ledger: Ledger | undefined; failed: boolean; minCrowd: number }) {
  if (!IS_DEPLOYED) return <p className="mt-10 text-lg font-medium">No fund address is set for this build.</p>
  const rounds = ledger?.rounds
  const last = rounds?.[0]
  return (
    <dl className="mt-10 border-t-2 border-ink">
      <Network />
      <Source />
      <Row name="Closed rounds" state={failed ? (rounds ? 'stale' : 'unavailable') : rounds ? undefined : 'loading'}>
        {rounds ? (
          <>
            {last ? `${last.id + 1n} so far` : 'None yet'}.{' '}
            <a className={LINK} href={`${EXPLORER}/address/${FUND}#events`}>Inspect settlement events</a>
          </>
        ) : failed ? 'Unable to read the history.' : 'Reading the latest round…'}
      </Row>
      {failed ? (
        <Row name="Holds what it owes" state={last ? 'stale' : 'unavailable'}>The latest round could not be confirmed.</Row>
      ) : last ? (
        <LastRound round={last} minCrowd={minCrowd} />
      ) : (
        <Row name="Holds what it owes" state={rounds ? 'pending' : 'loading'}>
          {rounds ? 'No round has closed yet, so there is nothing to check.' : 'Reading the fund'}
        </Row>
      )}
      <Keeper />
      <Row name="This page">
        Built from <a className={LINK} href={`${REPO}/tree/${__COMMIT__}`}>{__COMMIT__ === 'main' ? 'the main branch' : `commit ${__COMMIT__.slice(0, 7)}`}</a>
        {__COMMIT__ !== 'main' && <Copy value={__COMMIT__} what="the commit" />}
      </Row>
    </dl>
  )
}

/** `limit` says what the answer does not mean. `again` is there for a check that does not ask again by itself. */
function Row({ name, state, limit, again, children }: { name: string; state?: State; limit?: ReactNode; again?: () => void; children: ReactNode }) {
  const Icon = state && ICONS[state]
  return (
    <div className="grid gap-x-10 gap-y-1 border-b border-ink/20 py-4 md:grid-cols-[14rem_1fr_9rem]">
      <dt className="font-semibold">{name}</dt>
      <dd className="min-w-0">
        {children}
        {limit && <span className="mt-1 block max-w-[60ch] text-ink/80">{limit}</span>}
        {again && state === 'unavailable' && (
          <button type="button" aria-label={`Ask again: ${name}`} onClick={again} className="block min-h-11 cursor-pointer font-semibold underline underline-offset-4">Ask again</button>
        )}
      </dd>
      {state && Icon && (
        <dd className={cn('flex items-center gap-2 font-semibold md:justify-self-end', state === 'verified' && 'text-bronze-deep', state === 'failed' && 'text-alert', (state === 'stale' || state === 'pending') && 'text-wait')}>
          <Icon aria-hidden="true" weight="bold" className={cn('size-5', state === 'loading' && 'animate-spin motion-reduce:animate-none')} />
          <span role="status">{STATE_NAMES[state]}</span>
        </dd>
      )}
    </div>
  )
}

function Network() {
  const { data: block, isError, dataUpdatedAt } = useBlock({ chainId: CHAIN_ID, query: { refetchInterval: 6_000 } })
  // Against this device's clock, not against the last answer: an endpoint that is stuck keeps answering.
  const age = useDeviceClock() / 1000 - Number(block?.timestamp ?? 0)
  const state: State = block ? (isError ? 'stale' : blockState(age)) : isError ? 'unavailable' : 'loading'
  return (
    <Row name="Network" state={state}>
      BNB testnet, chain {CHAIN_ID}
      {block ? `, block ${block.number.toLocaleString('en-US')}${isError ? '. Refresh failed.' : state === 'stale' ? '. By the clock of this device it is not from the last minute.' : ''}` : isError ? '. The endpoint does not answer.' : ''}
      {block && <span className="block text-sm text-ink/80">Last read {timestamp(dataUpdatedAt)}</span>}
    </Row>
  )
}

function Source() {
  const { data, isError, isFetching, dataUpdatedAt, refetch } = useSourceMatch()
  const state: State = data === undefined ? (isError && !isFetching ? 'unavailable' : 'loading') : data ? 'verified' : 'failed'
  return (
    <Row name={FUND.toLowerCase() === V3_FUND ? 'Contract code, version 3' : 'Contract code'} state={state} again={() => void refetch()} limit={state === 'verified' ? 'It shows which code runs. It is not a security audit, and nobody outside has done one.' : undefined}>
      <a className={cn(LINK, 'font-mono text-[0.95rem]')} href={`${EXPLORER}/address/${FUND}`}>{FUND}</a>
      <Copy value={FUND} what="the address of the fund" />
      <span className="block text-ink/80">
        {state === 'verified' ? 'Sourcify built the public source and got this code.' : state === 'failed' ? 'Sourcify has no matching source for it.' : state === 'unavailable' ? 'Sourcify does not answer.' : 'Asking Sourcify'}
      </span>
      {dataUpdatedAt > 0 && <span className="block text-sm text-ink/80">Last read {timestamp(dataUpdatedAt)}</span>}
    </Row>
  )
}

function LastRound({ round, minCrowd }: { round: PastRound; minCrowd: number }) {
  const { data, isError, isFetching, refetch } = useAnswer(round, minCrowd)
  const state: State = data ? (data.solvent ? 'verified' : 'failed') : isError && !isFetching ? 'unavailable' : 'loading'
  return (
    <Row name="Holds what it owes" state={state} again={() => void refetch()} limit={data && `The contract worked it out when round ${round.id + 1n} closed. It says nothing about now or later.`}>
      Round {String(round.id + 1n)}: {data ? (data.solvent ? 'yes' : 'no') : state === 'unavailable' ? 'Zama does not answer' : 'asking Zama to open the answer, which can take fifteen seconds'}
    </Row>
  )
}

function Keeper() {
  const { data, isError, refetch } = useKeeperVisit()
  const now = useDeviceClock() / 1000
  const { state, text } = data !== undefined && !isError ? keeperStatus(data, now) : { state: isError ? 'unavailable' : 'loading', text: isError ? 'The hosted keeper does not answer.' : 'Asking the hosted keeper' } as const
  return (
    <Row name="Keeper, watches only" state={state} again={() => void refetch()} limit={
      <>A second keeper has its own wallet and is started by hand. <a className={LINK} href={`${EXPLORER}/tx/${KEEPER_JOB}`}>It published the totals of round 1</a>.</>
    }>
      {text}{' '}
      {Boolean(data?.due?.length) && <><a className={LINK} href="#fund">Open the fund page</a>. It takes a connected wallet and a little test BNB for the fee.</>}
    </Row>
  )
}
