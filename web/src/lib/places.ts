/** Every page in one line each, so that the menu and the foot of the page tell them apart in the same words. */
export type Place = { href: string; label: string; about: string }

export const HOW: Place = { href: '#how', label: 'How it works', about: 'One round, step by step' }
export const CHALLENGE: Place = { href: '#challenge', label: 'Challenge', about: 'Make one decision during a bank run' }
export const DEMO: Place = { href: '#demo', label: 'Demo', about: 'See exactly how a withdrawal settles' }
export const LAB: Place = { href: '#lab', label: 'Lab', about: 'Stress a whole fund over many rounds' }
export const PRIVACY: Place = { href: '#privacy', label: 'Privacy', about: 'Find out what each person can see' }
export const PROOF: Place = { href: '#proof', label: 'Proof', about: 'Check the live contract and its records' }
export const LIVE: Place = { href: '#fund', label: 'Live fund', about: 'Use the app on BNB testnet' }

/** The shortest way through the site, for somebody with a minute. None of the stops needs a wallet. */
export const TOUR = [
  { ...CHALLENGE, stop: 'Live a bank run' },
  { ...LAB, stop: 'Stress a whole fund' },
  { ...PRIVACY, stop: 'See who sees what' },
  { ...PROOF, stop: 'Check the evidence' },
  { ...LIVE, stop: 'Look at the live fund' },
]

/** The invitation at the foot of a page: what makes sense after this one. */
export type Next = { title: string; note: string; href: string; label: string }
const NEXT = {
  challenge: { title: 'Now live through a bank run', note: 'One decision, three funds. No wallet and no sign-up.', href: CHALLENGE.href, label: 'Take the bank run challenge' },
  privacy: { title: 'You know what you were paid. Who else does?', note: 'Look at one round through four pairs of eyes.', href: PRIVACY.href, label: 'See what the blockchain reveals' },
  lab: { title: 'That was one round. Try many.', note: 'Follow a crowd until the locked money comes back.', href: LAB.href, label: 'Run a whole crowd' },
  proof: { title: 'Those are the rules. Did the contract keep them?', note: 'A shortage was settled on BNB testnet. Everything about it can be checked.', href: PROOF.href, label: 'Verify a real settlement' },
  fund: { title: 'The same contract is open now', note: 'It runs on BNB testnet, with play money. You can look around without a wallet.', href: LIVE.href, label: 'Explore the live fund' },
  demo: { title: 'No test tokens yet?', note: 'The demo settles the same kind of round without a wallet.', href: DEMO.href, label: 'Try the demo' },
} satisfies Record<string, Next>
export const AFTER = { home: NEXT.challenge, challenge: NEXT.lab, demo: NEXT.lab, lab: NEXT.privacy, privacy: NEXT.proof, proof: NEXT.fund, fund: NEXT.demo }
