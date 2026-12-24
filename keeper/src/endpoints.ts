import { bscTestnet } from 'viem/chains'

export const LOCAL_CHAIN = 31337
/** BNB testnet makes a block every second or so. An endpoint this far behind has stopped following it. */
const OLDEST_BLOCK_SECONDS = 120

export type Endpoint = { url: string; id?: number; blockAt?: number }

/** An endpoint that is stuck still answers, so everything looks quiet. A local chain keeps its own time. */
export const tooOld = (chainId: number, blockAt: number, now: number) => chainId === bscTestnet.id && now - blockAt > OLDEST_BLOCK_SECONDS

/** Those that answer, with the ones that are stuck last. Test networks only, whatever an endpoint says it is. */
export function bestEndpoints(endpoints: Endpoint[], now: number): { id: number; urls: string[] } {
  const answering = endpoints.filter((endpoint): endpoint is Required<Endpoint> => endpoint.id !== undefined && endpoint.blockAt !== undefined)
  const [first] = answering
  if (!first) throw new Error('No endpoint answers.')
  if (answering.some(({ id }) => id !== first.id)) throw new Error('The endpoints are for different chains.')
  if (first.id !== bscTestnet.id && first.id !== LOCAL_CHAIN) throw new Error(`Chain ${first.id} is not BNB testnet.`)
  const stuck = ({ id, blockAt }: Required<Endpoint>) => tooOld(id, blockAt, now)
  return { id: first.id, urls: [...answering.filter((e) => !stuck(e)), ...answering.filter(stuck)].map(({ url }) => url) }
}
