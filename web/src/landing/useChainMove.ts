import { useEffect, useState } from 'react'
import { useReducedMotion } from '../lib/watch'

type Move = 'deposit' | 'withdraw' | 'blank'
export const MOVES: { value: Move; label: string }[] = [
  { value: 'deposit', label: 'Deposit' },
  { value: 'withdraw', label: 'Withdraw' },
  { value: 'blank', label: 'Blank' },
]
const SCRAMBLE_STEPS = 9
const SCRAMBLE_MS = 45

/** Your move on one side, and what the chain records of it on the other. */
export function useChainMove() {
  const [move, setMove] = useState<Move>('withdraw')
  const [amount, setAmount] = useState(400)
  return { move, setMove, amount, setAmount, sealed: useSealed(`${move}:${amount}`) }
}

/** Two fresh random values whenever `key` changes, as encryption gives a new result every time. */
function useSealed(key: string): string[] {
  const still = useReducedMotion()
  const [values, setValues] = useState(() => [randomHandle(), randomHandle()])
  useEffect(() => {
    let left = still ? 1 : SCRAMBLE_STEPS
    const timer = setInterval(() => {
      setValues([randomHandle(), randomHandle()])
      left -= 1
      if (left <= 0) clearInterval(timer)
    }, SCRAMBLE_MS)
    return () => clearInterval(timer)
  }, [key, still])
  return values
}

const randomHandle = () =>
  `0x${Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) => byte.toString(16).padStart(2, '0')).join('')}`
