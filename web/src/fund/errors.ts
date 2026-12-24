import { matchZamaError, ZamaError } from '@zama-fhe/sdk'
import { BaseError, ContractFunctionRevertedError, HttpRequestError, TimeoutError, UnauthorizedProviderError, UserRejectedRequestError } from 'viem'
import { PlainError } from './useSend'

const REVERTS: Record<string, string> = {
  EpochStillOpen: 'This round is still open. Try again when the timer reaches zero.',
  EpochOver: 'The time of this round is up, so nobody can join it any more. Close it, then move in the next one.',
  WrongEpoch: 'A lock can only start two rounds after it was announced.',
  Lapsed: 'Nobody started this lock in time, so it has lapsed.',
  NotStarted: 'This lock never started, so there is nothing to return.',
  TooEarly: 'It is too early for that. Try again when the timer reaches zero.',
  AlreadyDone: 'Someone already did this. Reload to see the result.',
  CrowdTooSmall: 'Too few wallets moved in that round, so its totals stay hidden.',
  NotManager: 'Only the council can lock money.',
  NotMember: 'Only a member of the council can do this.',
  NeedsSecondMember: 'You suggested this lock, so another member has to agree to it.',
  Expired: 'This suggestion ran out. Make a new one.',
  NothingToSettle: 'This payout was already collected.',
  ERC7984UnauthorizedSpender: 'The fund may not move your private USDC yet. Finish the wallet steps first.',
}

/** Turns a wallet, chain or relayer failure into what happened and what to do next. */
export function explain(error: unknown): string {
  if (error instanceof PlainError) return error.message
  const known = matchZamaError(error, {
    SIGNING_REJECTED: () => 'You declined the request in your wallet. Nothing was sent.',
    ENCRYPTION_FAILED: () => 'Your browser could not encrypt the amount. Reload the page and try again.',
    RELAYER_REQUEST_FAILED: () => "Zama's testnet relayer did not answer. Nothing was sent. Try again in a minute.",
    SIGNING_FAILED: () => 'Your wallet could not sign the request. Unlock it, check it is on BNB testnet, and try again.',
    RPC_RATE_LIMITED: () => 'The BNB testnet endpoint is busy. Try again in a minute.',
    TRANSACTION_OUTCOME_UNKNOWN: () => 'The transaction was sent but not confirmed. Check your wallet before retrying.',
    NOT_ENTITLED: () => 'This wallet is not allowed to read that amount.',
    INSUFFICIENT_ERC20_BALANCE: () => 'This wallet does not hold enough public test USDC.',
  })
  if (known) return known
  if (error instanceof BaseError) {
    if (error.walk((e) => e instanceof UserRejectedRequestError)) {
      return 'You declined the request in your wallet. Nothing was sent.'
    }
    if (error.walk((e) => e instanceof UnauthorizedProviderError)) {
      return 'Your wallet has not allowed this site to use this account. Disconnect, then connect again.'
    }
    const revert = error.walk((e) => e instanceof ContractFunctionRevertedError)
    if (revert instanceof ContractFunctionRevertedError) {
      const name = revert.data?.errorName ?? ''
      return REVERTS[name] ?? `The fund refused the transaction${name ? ` (${name})` : ''}.`
    }
    if (error.walk((e) => e instanceof TimeoutError || e instanceof HttpRequestError)) {
      return 'The BNB testnet endpoint did not answer in time. Check your wallet activity, then try again.'
    }
    return firstSentence(error.shortMessage)
  }
  if (error instanceof ZamaError) return `The request to Zama failed (${error.code}). Try again in a minute.`
  return error instanceof Error ? firstSentence(error.message) : 'The request failed. Try again.'
}

/** Library messages can append whole payloads after the first line. */
const firstSentence = (text: string) => text.split('\n')[0]!.slice(0, 160)
