import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cost, GAS, neededNow, Interrupted, JOIN_USDC, remaining, type Helper, type State, type Step } from '../src/shortage-plan.ts'

const newcomer = (): Helper => ({ movedIn: -1, waiting: false, publicUsdc: 0n, approved: false, hasPrivate: false, allowsFund: false })
const start = (): State => ({
  now: 1000, round: 1, closesAt: 900, manager: { movedIn: 0, waiting: true }, second: newcomer(), third: newcomer(),
  firstRound: 1, locksBefore: 0, locks: [], proposed: false, totalsOpen: false,
})

/** What the chain would look like after the step. */
function after(state: State, { name, by }: Step): State {
  const change = (part: Partial<Helper>) => ({ ...state, [by]: { ...state[by], ...part } })
  switch (name) {
    case 'mint': return change({ publicUsdc: JOIN_USDC })
    case 'approve': return change({ approved: true })
    case 'convert': return change({ hasPrivate: true, publicUsdc: 0n, approved: false })
    case 'allow': return change({ allowsFund: true })
    case 'join': case 'leave': return change({ movedIn: state.round, waiting: true })
    case 'closeQuiet': return { ...state, round: state.round + 1, closesAt: state.now + 300 }
    case 'closeRun': return { ...state, round: state.round + 1, closesAt: state.now + 300, totalsOpenAt: state.now + 1800 }
    case 'propose': return { ...state, proposed: true }
    case 'lock': return { ...state, locks: [...state.locks, { unlocksAt: state.now + 3600, returned: false }] }
    case 'collect': return change({ waiting: false })
    case 'openTotals': return { ...state, totalsOpen: true }
    case 'returnLock': return { ...state, locks: state.locks.map((lock) => ({ ...lock, returned: true })) }
  }
}

test('goes from nothing to the end, one step at a time, never early', () => {
  let state = start()
  const story: string[] = []
  for (let steps = remaining(state); steps.length > 0; steps = remaining(state)) {
    const step = steps[0]!
    state = { ...state, now: Math.max(state.now, step.notBefore ?? 0) }
    story.push(`${step.by} ${step.name}`)
    state = after(state, step)
    assert.equal(remaining(state).length, steps.length - 1, `${step.name} was not counted as done`)
  }
  const leaving = story.flatMap((line, i) => (line.endsWith(' leave') ? [i] : []))
  assert.equal(leaving.length, 3)
  assert.ok(story.indexOf('manager propose') > story.indexOf('manager closeQuiet'))
  assert.ok(Math.min(...leaving) > story.indexOf('second lock'))
  assert.ok(story.indexOf('manager closeRun') > Math.max(...leaving))
  assert.equal(story.at(-1), 'manager returnLock')
})
test('waits for the clock before closing', () => {
  const joined = { ...newcomer(), movedIn: 1, waiting: true }
  const [next] = remaining({ ...start(), second: joined, third: joined, closesAt: 5000 })
  assert.deepEqual(next, { name: 'closeQuiet', by: 'manager', notBefore: 5000 })
})
test('stops when somebody else closes a round too early', () => {
  assert.throws(() => remaining({ ...start(), round: 2 }), Interrupted)
  const joined = { ...newcomer(), movedIn: 1, waiting: true }
  assert.throws(() => remaining({ ...start(), round: 3, second: joined, third: joined, locks: [{ unlocksAt: 1, returned: false }] }), Interrupted)
})
test('an old payout from before the story is not mistaken for the run', () => {
  assert.equal(remaining(start()).filter((step) => step.name === 'collect').length, 3)
})
test('will not start the part that must not stop halfway without the money for all of it', () => {
  const steps = remaining(start())
  assert.equal(neededNow(steps, 100n), GAS.mint * 110n)
  const ready = steps.slice(steps.findIndex((step) => step.name === 'join'))
  const untilRunCloses = ready.slice(0, ready.findIndex((step) => step.name === 'closeRun') + 1)
  assert.equal(untilRunCloses.filter((step) => step.name === 'leave').length, 3)
  assert.equal(neededNow(ready, 100n), cost(untilRunCloses, 110n))
  const afterwards = ready.slice(untilRunCloses.length)
  assert.equal(neededNow(afterwards, 100n), GAS.collect * 110n)
  assert.equal(neededNow([], 100n), 0n)
})
test('the cost is the sum of what is left', () => {
  assert.equal(cost([{ name: 'join', by: 'second' }, { name: 'lock', by: 'manager' }], 2n), (GAS.join + GAS.lock) * 2n)
})
