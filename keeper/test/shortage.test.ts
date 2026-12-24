import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cost, EVERYONE, GAS, Interrupted, JOIN_USDC, neededNow, remaining, type Person, type State, type Step } from '../src/shortage-plan.ts'

const newcomer = (): Person => ({ movedIn: -1, waiting: false, publicUsdc: 0n, approved: false, hasPrivate: false, allowsFund: false })
const start = (recovery = false): State => ({
  now: 1000, round: 1, closesAt: 900, people: { manager: newcomer(), second: newcomer(), third: newcomer() },
  firstRound: 1, proposed: false, totalsOpen: false, recovery,
})
const everyone = (part: Partial<Person>) => ({ manager: { ...newcomer(), ...part }, second: { ...newcomer(), ...part }, third: { ...newcomer(), ...part } })

/** What the chain would look like after the step. */
function after(state: State, { name, by }: Step): State {
  const change = (part: Partial<Person>) => ({ ...state, people: { ...state.people, [by]: { ...state.people[by], ...part } } })
  const closed = { ...state, round: state.round + 1, closesAt: state.now + 300 }
  switch (name) {
    case 'mint': return change({ publicUsdc: JOIN_USDC[by] })
    case 'approve': return change({ approved: true })
    case 'convert': return change({ hasPrivate: true, publicUsdc: 0n, approved: false })
    case 'allow': return change({ allowsFund: true })
    case 'join': case 'leave': case 'leaveRest': case 'blank': return change({ movedIn: state.round, waiting: true })
    case 'propose': return { ...state, proposed: true }
    case 'announce': return { ...state, proposed: false, lock: { announcedIn: state.round, unlocksAt: 0, returned: false } }
    case 'closeQuiet': case 'closeNotice': case 'closeRecovery': return closed
    case 'closeRun': return { ...closed, totalsOpenAt: state.now + 1800 }
    case 'startLock': return { ...state, lock: { ...state.lock!, unlocksAt: state.now + 3600 } }
    case 'collect': case 'collectRest': return change({ waiting: false })
    case 'openTotals': return { ...state, totalsOpen: true }
    case 'returnLock': return { ...state, lock: { ...state.lock!, returned: true } }
  }
}
function play(from: State) {
  let state = from
  const story: string[] = []
  for (let steps = remaining(state); steps.length > 0; steps = remaining(state)) {
    const step = steps[0]!
    state = { ...state, now: Math.max(state.now, step.notBefore ?? 0) }
    story.push(`${step.by} ${step.name}`)
    state = after(state, step)
    assert.equal(remaining(state).length, steps.length - 1, `${step.name} was not counted as done`)
  }
  return { story, state }
}

test('goes from nothing to the end, one step at a time, in the right order', () => {
  const { story } = play(start())
  const at = (line: string) => { assert.ok(story.includes(line), line); return story.indexOf(line) }
  const all = (name: string) => EVERYONE.map((who) => at(`${who} ${name}`))
  assert.ok(Math.max(...all('join')) < at('second announce'))
  assert.ok(at('second announce') < at('manager closeQuiet'))
  assert.ok(at('manager closeQuiet') < at('manager closeNotice') && at('manager closeNotice') < at('manager startLock'))
  assert.ok(at('manager startLock') < Math.min(...all('leave')))
  assert.ok(Math.max(...all('leave')) < at('manager closeRun'))
  assert.equal(story.at(-1), 'manager returnLock')
})
test('the recovery follows once the lock is back, and can be added to a finished story', () => {
  const tail = ['manager returnLock', 'manager leaveRest', 'second blank', 'manager closeRecovery', 'manager collectRest']
  assert.deepEqual(play(start(true)).story.slice(-5), tail)
  assert.deepEqual(play({ ...play(start()).state, recovery: true }).story, tail.slice(1))
})
test('waits for the clock before closing', () => {
  const state: State = { ...start(), people: everyone({ movedIn: 1, waiting: true }), closesAt: 5000, lock: { announcedIn: 1, unlocksAt: 0, returned: false } }
  assert.deepEqual(remaining(state)[0], { name: 'closeQuiet', by: 'manager', notBefore: 5000 })
})
test('a wallet that missed the first round joins the next, and the lock waits for it', () => {
  const people = { ...everyone({ movedIn: 1, waiting: true }), third: { ...newcomer(), hasPrivate: true, allowsFund: true } }
  const names = remaining({ ...start(), round: 2, people }).slice(0, 4).map((step) => `${step.by} ${step.name}`)
  assert.deepEqual(names, ['third join', 'manager propose', 'second announce', 'manager closeQuiet'])
})
test('a lock that lapsed before it started is suggested again', () => {
  const state: State = { ...start(), round: 3, people: everyone({ movedIn: 1, waiting: true }) }
  const names = remaining(state).map((step) => step.name)
  assert.deepEqual(names.slice(0, 5), ['propose', 'announce', 'closeQuiet', 'closeNotice', 'startLock'])
  assert.equal(play(state).story.at(-1), 'manager returnLock')
})
test('stops when the round with the run closed without all three', () => {
  const state: State = { ...start(), round: 4, people: everyone({ movedIn: 1 }), lock: { announcedIn: 1, unlocksAt: 9, returned: false } }
  assert.throws(() => remaining(state), Interrupted)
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
