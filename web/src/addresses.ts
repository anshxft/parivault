import { isAddress, zeroAddress, type Address } from 'viem'

const configured = import.meta.env.VITE_FUND_ADDRESS ?? ''

export const FUND: Address = isAddress(configured) ? configured : zeroAddress
export const IS_DEPLOYED = FUND !== zeroAddress

/** Zama's confidential mock USDC on BNB testnet, and the mintable public token under it. */
export const PRIVATE_USDC: Address = '0xbD875FBC6048461f703691793049Da082CeF9e78'
export const PUBLIC_USDC: Address = '0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC'
export { USDC_DECIMALS } from './usdc'
export const EXPLORER = 'https://testnet.bscscan.com'
export const REPO = 'https://github.com/anshxft/parivault'
export const DOCS = `${REPO}#readme`
