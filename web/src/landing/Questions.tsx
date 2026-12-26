import { Written } from '../motion/Written'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { REPO } from '../addresses'

type Question = { ask: string; answer: string; link?: { href: string; label: string } }

const GROUPS: { name: string; questions: Question[] }[] = [
  {
    name: 'Privacy',
    questions: [
      {
        ask: 'What can everyone see?',
        answer:
          'Which wallets moved and when, and encrypted references that point to the amounts. After a round, anyone can check that the fund holds what it owes. If at least three wallets withdrew, anyone can publish the totals after a delay. Your own amounts, and whether you put money in or took it out, stay hidden. Zama’s service holds the keys, split among several operators. If enough of them worked together, they could read everything.',
      },
      {
        ask: 'What if I am the only one leaving?',
        answer:
          'With fewer than three withdrawing wallets, the contract masks the requested and paid totals as zero. People can still see that your wallet moved, and blank moves from others give you company. In a very quiet round that is short of cash, a large holder may be able to estimate a lone deposit from their own payout.',
      },
    ],
  },
  {
    name: 'Withdrawals and costs',
    questions: [
      {
        ask: 'How is my payout worked out?',
        answer:
          'When the round closes, the contract divides the cash by everything that was asked for. That gives one share, and it is used for every request in the round. The exit cost comes off your part, and you collect the rest in private USDC.',
      },
      {
        ask: 'What happens to the part that is not paid?',
        answer:
          'It stays in your position. When there is cash again, for example because a lock has ended, you ask for it again in a later round. Your place in line never matters, because there is no line.',
      },
      {
        ask: 'What does leaving cost?',
        answer:
          'A fully funded round has no exit cost. At half funding, about 1.6% of your gross payout stays in the fund. The maximum is about 6.1% of the gross payout. Later rounds credit that amount to active positions. Network fees are separate.',
      },
    ],
  },
  {
    name: 'Simulated interest',
    questions: [
      {
        ask: 'Is the interest real?',
        answer:
          'No, it is play money put in beforehand. While something is locked, every position earns 500% a year, which stands for 5% sped up a hundred times. Nothing is invested. The locks only stand in for loans or treasury bills, so that a shortage can really happen on testnet.',
      },
      {
        ask: 'Why does everyone earn the same rate?',
        answer:
          'To keep the locked amount secret. If interest depended on it, you could divide what you earned by what you hold and work out how much is locked. After a quiet round that could be one person’s deposit. So the rate is public, fixed, and the same however much is locked.',
      },
      {
        ask: 'Would this interest work with real money?',
        answer:
          'Not this way. Before it pays, the fund checks that enough was put in for the most that everyone could have deposited, and it counts every move as a full deposit. That uses public numbers only, so it gives nothing away. But most of the reserve sits idle. With play money that costs nothing. With real money it would be far too expensive.',
        link: { href: `${REPO}/blob/main/docs/MAINNET_READINESS.md#the-interest-reserve`, label: 'What real money would need' },
      },
    ],
  },
  {
    name: 'Who can do what',
    questions: [
      {
        ask: 'Can the people who run it take my money?',
        answer:
          'No. Two of three council wallets must approve a temporary lock. One operator controls all three on testnet. They have to announce it two rounds ahead, and a lock cannot take cash below a quarter of what the fund owes. The money never leaves the contract, and when the time is up anyone can return it to cash. The council can read eligible totals after a round closes. It cannot withdraw your money.',
      },
      {
        ask: 'Who closes a round?',
        answer: 'Anyone, once the timer ends. No one has special rights to close it, delay it or pick who is paid. A small program in our code can do it on a timer, and anyone can run it.',
      },
    ],
  },
  {
    name: 'Testnet and limits',
    questions: [
      {
        ask: 'What do I need to try the live fund?',
        answer:
          'A browser wallet and a little test BNB for fees. The fund gives you play USDC and walks you through the rest. To see a run without any of that, use the demo.',
      },
      {
        ask: 'Has anybody audited it?',
        answer:
          'No. Nobody outside the project has reviewed the contract. Our own tests found two leaks, and both are fixed. There are limits we know of and cannot remove, and they are written down.',
        link: { href: `${REPO}/blob/main/docs/LIMITATIONS.md`, label: 'Read the limitations' },
      },
    ],
  },
]

export function Questions() {
  return (
    <section id="questions" aria-labelledby="questions-title" className="scroll-mt-20">
      <div className="mx-auto grid max-w-[90rem] gap-x-16 gap-y-10 px-5 py-24 sm:px-8 md:py-32 lg:grid-cols-2">
        <h2 id="questions-title" className="title max-w-[14ch] lg:sticky lg:top-28 lg:self-start">
          <Written>Questions before you join</Written>
        </h2>
        <div className="space-y-12">
          {GROUPS.map(({ name, questions }, g) => (
            <section key={name} aria-label={name}>
              <h3 className="border-b border-ink/20 pb-3 text-lg font-medium text-ink/80">{name}</h3>
          {questions.map(({ ask, answer, link }, i) => (
            <details key={ask} name="questions" open={g === 0 && i === 0} className="answer group border-b border-ink/20">
              <summary className="flex min-h-18 cursor-pointer list-none items-center justify-between gap-6 py-4 text-xl font-semibold tracking-tight [&::-webkit-details-marker]:hidden">
                {ask}
                <PlusIcon aria-hidden="true" className="size-7 shrink-0 transition-transform duration-300 ease-(--ease-out) group-open:rotate-45 motion-reduce:transition-none" />
              </summary>
              <div className="max-w-[58ch] pb-7 text-lg leading-relaxed text-ink/90">
                <p>{answer}</p>
                {link && (
                  <a href={link.href} className="mt-1 inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                    {link.label}
                  </a>
                )}
              </div>
            </details>
          ))}
            </section>
          ))}
        </div>
      </div>
    </section>
  )
}
