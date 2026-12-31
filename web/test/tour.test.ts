import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { formatUsdc } from '../src/fund/amount.ts'
import { play, statement } from '../src/challenge/play.ts'
import { EXAMPLE, STEPS } from '../src/landing/request.ts'
import { AFTER, TOUR } from '../src/lib/places.ts'
import { micro, money, share } from '../src/lib/money.ts'
import { interestIn, sharesOf, type TestnetRun } from '../src/proof/run.ts'
import { FACTS, ROLES, sightOf, stateOf, tally } from '../src/privacy/rules.ts'

test('the tour leads from one stop to the next, and never to the page you are on', () => {
  const pages = ['home', 'challenge', 'lab', 'privacy', 'proof'] as const
  assert.deepEqual(pages.map((page) => AFTER[page].href), TOUR.map(({ href }) => href))
  for (const [page, { href }] of Object.entries(AFTER)) assert.notEqual(href, `#${page}`)
})

test('the request on the home page adds up, and its amounts are only shown to their owner', () => {
  const { asked, paid, cost, left } = EXAMPLE
  assert.equal(paid + cost + left, asked)
  assert.deepEqual([paid, cost, left], [492_187_500n, 7_812_500n, 500_000_000n])
  const figure = /\d+\.\d\d/
  for (const { contract, others } of STEPS) for (const { text } of [...contract, ...others]) assert.doesNotMatch(text, figure)
})

test('a request of 40,000 is reported before and after the exit cost', () => {
  const s = statement(play('part', 1), 0)
  assert.deepEqual([s.requested, s.gross, s.cost, s.net, s.left], [40_000e6, 20_214_843_750, 302_734_375, 19_912_109_375, 79_785_156_250])
  assert.equal(s.gross - s.cost, s.net)
  assert.equal(s.start - s.gross, s.left)
  assert.equal(money(micro(s.net)), '19,912.11')
  assert.equal(share(micro(s.net), micro(s.requested)), '49.78%')
  assert.equal(share(micro(s.gross), micro(s.requested)), '50.54%')
})

test('every line of the privacy page is counted once, and a masked total is never called readable', () => {
  for (const { value: role } of ROLES) {
    const { now, later, never } = tally(role)
    assert.equal(now + later + never, FACTS.length)
    assert.equal(FACTS.filter((fact) => sightOf(fact, role) === null || fact.masked).length, never)
    for (const fact of FACTS) if (fact.masked) assert.equal(stateOf(fact, role), 'Reads zero for everybody')
  }
})

test('the recorded shortage adds up: payouts, totals and the interest between them', () => {
  const run = JSON.parse(readFileSync(new URL('../../evidence/testnet-run.json', import.meta.url), 'utf8')) as TestnetRun
  const shortage = run.rounds!.find(({ name }) => name === 'shortage')!
  const wallets = sharesOf(shortage)
  const sum = (key: 'held' | 'paid') => wallets.reduce((total, wallet) => total + wallet[key]!, 0n)
  const { requested, paid } = shortage.totals!
  assert.equal(sum('held') + interestIn(shortage), BigInt(requested))
  assert.equal(formatUsdc(interestIn(shortage)), '0.015257')
  assert.ok(interestIn(shortage) <= BigInt(run.books!.interestAtMost))
  // Each payout rounds down by itself, so the total can be ahead by less than one unit for each wallet.
  const rounding = BigInt(paid) - sum('paid')
  assert.ok(rounding >= 0n && rounding < BigInt(wallets.length))
  assert.equal(money(BigInt(paid)), '984.38')
})
