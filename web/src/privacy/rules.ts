/** Who may read what, as the contracts enforce it. `test` names the contract test that breaks if a line stops being true. */
export type Role = 'you' | 'other' | 'council' | 'public'
export const ROLES: { value: Role; label: string }[] = [
  { value: 'you', label: 'You' },
  { value: 'other', label: 'Another investor' },
  { value: 'council', label: 'The council' },
  { value: 'public', label: 'Anyone' },
]
export const ALL: Role[] = ROLES.map(({ value }) => value)

export type Fact = {
  what: string
  /** Its name in the short table, for the lines that are in it. */
  short?: string
  value: string
  readers: Role[]
  /** Said to those who may read it only under a condition, or later. */
  when?: Partial<Record<Role, string>>
  /** The contract puts zero in its place. */
  masked?: true
  /** Why everyone else is refused. */
  why: string
  test: string
}

/** One invented round: you withdraw 400 of your 1,000, two others leave as well, and two people put money in. */
export const FACTS: Fact[] = [
  { what: 'Which wallets moved, and when', short: 'Which wallets moved, and when', value: '5 wallets, with their addresses', readers: ALL, why: '', test: 'test_depositRedeemAndDecoyLookIdentical' },
  { what: 'Whether you put money in, took it out or sent a blank', short: 'Whether you put money in or took it out', value: 'You took money out', readers: ['you'], why: 'Every move sends two encrypted amounts through the same call and touches the same storage.', test: 'test_depositRedeemAndDecoyLookIdentical' },
  { what: 'The amount you asked for', short: 'What you asked for', value: '400.00', readers: ['you'], why: 'The access list for this number has two entries: you and the fund itself.', test: 'test_onlyTheHolderReadsTheRequestAndThePayout' },
  { what: 'Your unrequested position before settlement', value: '600.00', readers: ['you'], why: 'The access list for this number has two entries: you and the fund itself.', test: 'test_holderReadsOwnPositionAndOthersCannot' },
  { what: 'What you were paid', short: 'What you were paid', value: '196.10', readers: ['you'], why: 'The payout is a private transfer. Only you and the contracts that handle it may read it.', test: 'test_onlyTheHolderReadsTheRequestAndThePayout' },
  { what: 'The share paid on every request', value: '49.0%', readers: [], when: { you: 'Not readable, but you can divide what you got by what you asked for.' }, why: 'The fund keeps it to itself. Anyone who withdrew can still work it out from their own payout.', test: 'test_nobodyReadsTheRatio' },
  { what: 'Total asked for, when three or more wallets withdrew', short: 'The total of a round, if three or more withdrew', value: '1,850.00', readers: ['council', 'public', 'you', 'other'], when: { council: 'Once a member opens it after close', public: 'After public disclosure', you: 'After public disclosure', other: 'After public disclosure' }, why: '', test: 'test_disclosureOpensOnlyAfterDelay' },
  { what: 'The same total, when only one or two withdrew', value: '0.00', readers: [], masked: true, why: 'The contract puts zero in its place. A total over one or two people is close to reading them directly.', test: 'test_smallCrowdIsNeverDisclosed' },
  { what: 'How much cash the fund has right now', short: 'The cash there is right now', value: '2,300.00', readers: [], why: 'Not even the council may read it. The difference between two looks would be somebody’s deposit.', test: 'test_managerCannotReadLiveLiquidity' },
  { what: 'How much the council wants to lock', value: '1,000.00', readers: ['council'], why: 'A suggestion is encrypted for the three members and nobody else.', test: 'test_onlyMembersReadAProposal' },
  { what: 'How much was really locked', value: '930.00', readers: [], why: 'It can be less than the council asked for, and the difference would tell them how much cash there was. In quiet rounds the council can still work it out from the cash left after two closes.', test: 'test_membersCannotReadSmallCrowdsLiveCashOrLockedAmounts' },
  { what: 'Whether the fund holds everything it owes', short: 'Whether the fund holds what it owes', value: 'Yes', readers: ALL, why: '', test: 'testFuzz_fundNeverOwesMoreThanItHolds' },
]

/** One word or two for the table: what this role gets to see, and when. */
export function sightOf({ readers, when, masked }: Fact, role: Role): string | null {
  if (masked) return 'Reads zero'
  if (!readers.includes(role)) return null
  const later = when?.[role]
  if (later) return role === 'council' ? 'After the close' : 'After the delay'
  if (readers.length === ALL.length) return 'Public'
  return role === 'you' ? 'Only you' : 'Council only'
}

/** Who gets past a refusal, and whether that ever changes. */
export function whoElse({ readers, masked }: Fact): string {
  if (masked) return 'Everybody reads zero, now and later.'
  if (readers.length === 0) return 'Nobody can read it, now or later.'
  if (readers.includes('council')) return 'The three council members can read it as soon as it is suggested. It is never opened to anybody else.'
  return 'Only you can read it. That does not change when the round closes or its totals are published.'
}

/** The same in words for one person looking at one line. A value behind a rule is never called missing or zero. */
export function stateOf(fact: Fact, role: Role): string {
  const sight = sightOf(fact, role)
  if (sight === null) return fact.readers.length === 0 ? 'Hidden from everybody' : fact.readers.includes('you') ? 'Private to the investor' : 'Council only'
  if (sight === 'Reads zero') return 'Reads zero for everybody'
  if (sight === 'Only you' || sight === 'Council only') return `Private, and open to ${role === 'you' ? 'you' : 'the council'}`
  if (sight === 'Public') return 'Public'
  return `Opens ${sight.toLowerCase()}`
}

/** Of everything on the list, how much this person may read at once, later or never. */
export function tally(role: Role): { now: number; later: number; never: number } {
  const later = FACTS.filter((fact) => !fact.masked && fact.readers.includes(role) && fact.when?.[role]).length
  const all = FACTS.filter((fact) => !fact.masked && fact.readers.includes(role)).length
  return { now: all - later, later, never: FACTS.length - all }
}
