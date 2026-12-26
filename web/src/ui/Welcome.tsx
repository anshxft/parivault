import { useEffect } from 'react'
import { useConnect, useSwitchChain } from 'wagmi'
import { CHAIN_ID } from '../config'
import { answerConnect, CONNECT_ID } from '../lib/connect'
import { explain } from '../fund/errors'
import { Button } from './Button'


/** For visitors without a wallet on the right chain: what this is, what they need, and the way in. */
export function Welcome({ connected }: { connected: boolean }) {
  useEffect(answerConnect, [])
  return (
    <section id={CONNECT_ID} className="grid scroll-mt-28 gap-x-20 gap-y-14 lg:grid-cols-[1.2fr_1fr]">
      <div className="max-w-[60ch]">
        <h2 className="text-[clamp(2rem,4vw,3.2rem)] leading-[1.05]">Connect to join the round</h2>
        <p className="mt-4 text-lg leading-relaxed">
          Use test tokens only on BNB testnet (chain 97). Your wallet address and timing are public. Each move amount is encrypted before it
          reaches the chain, and a deposit looks the same as a withdrawal. Within a round, no request earns a larger share by arriving
          first.
        </p>
        <WayIn connected={connected} />
      </div>
      <div>
        <h3 className="text-xl font-semibold">From nothing to your first move</h3>
        <ol className="mt-4 divide-y divide-ink/15 border-y border-ink/15 text-lg">
          <li className="py-4">1. A browser wallet such as MetaMask.</li>
          <li className="py-4">2. BNB testnet, chain 97. The page asks your wallet to switch.</li>
          <li className="py-4">
            3. A little test BNB for fees, from{' '}
            <a href="https://www.bnbchain.org/en/testnet-faucet" className="underline underline-offset-4">
              BNB Chain's faucet
            </a>
            .
          </li>
          <li className="py-4">4. Play USDC. You collect it here after you connect.</li>
          <li className="py-4">5. A move: put money in, ask for it back, or send a blank.</li>
        </ol>
      </div>
    </section>
  )
}

function WayIn({ connected }: { connected: boolean }) {
  const { connect, connectors, error, isPending } = useConnect()
  const { switchChain, isPending: isSwitching, error: switchError } = useSwitchChain()
  // Wallets that announce themselves are listed by name. The generic entry is only for older ones.
  const named = connectors.filter((connector) => connector.id !== 'injected')
  const wallets = named.length > 0 ? named : connectors
  const problem = error ?? switchError
  return (
    <>
      <div className="mt-7 flex flex-wrap gap-3">
        {connected ? (
          <Button disabled={isSwitching} onClick={() => switchChain({ chainId: CHAIN_ID })}>
            Switch to BNB testnet
          </Button>
        ) : (
          wallets.map((wallet) => (
            <Button
              key={wallet.uid}
              disabled={isPending}
              onClick={() => connect({ connector: wallet, chainId: CHAIN_ID })}
            >
              {named.length > 1 ? `Connect ${wallet.name}` : 'Connect wallet'}
            </Button>
          ))
        )}
        <a href="#demo" className="inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4">
          Try a run without a wallet
        </a>
      </div>
      {problem && (
        <p role="status" className="mt-3 font-medium text-alert">
          {problem.name === 'ProviderNotFoundError'
            ? 'No wallet found in this browser. Install MetaMask or open this page in a wallet browser.'
            : explain(problem)}
        </p>
      )}
    </>
  )
}
