# Economic model

## The problem

A fund with slow assets promises quick exits. Most days it keeps that promise from cash. On a bad day more people ask than there is
cash, and then it matters how the cash is shared. If it goes to whoever came first, running is the sensible thing to do, even for
people who think the fund is sound.

## Three ways to share the same cash

| | Open queue | Public equal shares | Parivault |
|---|---|---|---|
| Who is paid | Whoever came first | Everyone in the round, the same share | The same as public equal shares |
| Does speed help? | Yes | No | No |
| Can others watch you leave? | Yes | Yes | They see that your wallet moved |

The fair payout comes from the rounds, and encryption adds the privacy. We do not claim that encryption makes the payout
fairer. The [lab](https://parivault.vercel.app/#lab) runs one crowd through all three.

## The share

`share = min(1, cash / requested)`, in steps of 1/4096, rounded down.

What cannot be paid goes back to the holder's position. It is not a queue for the next round, and nobody ranks before anybody else.

## Leaving a short round costs a little

While at least a third of the requests can be paid, the fund keeps `(1 − share) / 32` of each payout. Below a third it keeps
`(2 − 4 × share) / 32`, which rises four times as fast:

| Share that can be paid | 100% | 75% | 50% | 33% | 25% | 10% | 1% |
|---|---|---|---|---|---|---|---|
| Kept from a payout | 0% | 0.8% | 1.6% | 2.1% | 3.1% | 4.9% | 5.0% |

The continuous formula tends to 6.25%. At the supported fill steps, the maximum cost ratio is about 6.1% of the gross allocation. Measured
against what was asked for it is never more than about 0.8%, because little is paid when the rate is high.

It goes to the people who stay, through an index, so nobody has to be paid one by one. One close credits at most 1/64 of a position,
and the rest waits for later closes. Anyone who deposits between a short round and the next close shares in it.

The cost also falls on people who really need their money that day. That is a choice, and the reason it stays small.

## One simulated withdrawal

On a fresh [Challenge](https://parivault.vercel.app/#challenge), choose **Take out everything**. The first seeded scenario
uses micro-USDC precision. Replay changes the crowd. The [regression test](../web/test/challenge.test.ts) checks both closes.

| First close | USDC |
|---|---:|
| Initial position and request | 100,000.000000 |
| Gross allocation | 49,194.335937 |
| Exit cost included in gross | 756.835937 |
| Net paid to the holder | 48,437.500000 |
| Unfilled amount back in the position | 50,805.664062 |
| Integer rounding | 0.000001 |

The holder receives the net amount and retains the unfilled position. Together these equal 99,243.164062 USDC.
The other 756.835938 consists of the exit cost plus one micro-USDC of rounding. Do not add gross and net together.

In this example the lock matures and the holder requests the unfilled amount again. The second close pays 50,805.664062.
The holder kept no active balance for credits, so the final value is 99,243.164062. For a partial request, add the credits
earned on the retained position once. Actual recovery depends on available cash and a new request.

## Locks

The council can put cash into a time lock, which stands for a slow asset. Five rules limit that, and none can be changed after
the fund is deployed:

1. A lock can only start two rounds after its announcement. The round in between is open to everyone in full, and requests made up
   to its end are paid from cash the lock cannot touch.
2. It lapses four round lengths after the close of the round it was announced in. After that the council has to announce
   again and give notice again.
3. At least a quarter of what the fund owed at the last close stays in cash when a lock starts.
4. A lock takes at most what was cash at the last close, never the live balance, because the difference could be one deposit.
5. The money never leaves the contract, and anyone can return it when its time is up.

The reserve limits locks. It does not stop withdrawals, so cash can fall below a quarter after people have been paid.

## Interest

Simulated. While something is locked, every position earns one public rate, paid from play money put in beforehand. On testnet it is
500% a year, which stands for 5% sped up a hundred times. Why it does not depend on the locked amount is in [Design](DESIGN.md).

## When locks never return

Equal shares cannot replace lost money. People who ask in a later round then find less than those before them, here as in any fund.
"The locks never pay back" in the lab shows it. What the fund does is treat everyone in one round alike, and tell everyone at every
close whether it still holds what it owes.
