import { test as base, expect, type Page } from '@playwright/test'

/** Fails a test when the page throws. Outside servers do not answer, so results do not depend on their mood. */
export const test = base.extend<{ cutOff: boolean }>({
  cutOff: [true, { option: true }],
  page: async ({ page, cutOff, baseURL }, provide) => {
    const thrown: string[] = []
    page.on('pageerror', (error) => thrown.push(error.message))
    if (cutOff) await page.route((url) => !url.href.startsWith(baseURL!) && url.protocol.startsWith('http'), (route) => route.abort())
    await provide(page)
    expect(thrown, 'errors thrown by the page').toEqual([])
  },
})
export { expect }

/** Recording a trace can hold WebKit up for seconds while this page is drawn. The tests are about what is there, not how soon. */
export async function openLanding(page: Page) {
  await page.goto('/')
  await expect(page.getByRole('main')).toBeVisible({ timeout: 20_000 })
}

/**
 * Waits for the foot of the page. The home page draws its first screen at once and adds the other sections one by one, so its foot
 * comes last: after 3 to 5 seconds in WebKit without a graphics card, on 26 December 2026 as before. Speed is measured elsewhere.
 */
export async function wholePage(page: Page) {
  await expect(page.getByRole('contentinfo')).toBeAttached({ timeout: 20_000 })
}

/** A wallet that lives in the page and signs nothing. `answers` decides how it reacts. */
export async function installWallet(page: Page, { chain, refuses = false, account = '0x70997970c51812dc3a010c7d01b50e0d17dc79c8' }: { chain: number; refuses?: boolean; account?: string }) {
  await page.addInitScript(({ chain, refuses, account: first }) => {
    const declined = Object.assign(new Error('User rejected the request.'), { code: 4001 })
    const listeners: Record<string, ((value: unknown) => void)[]> = {}
    let current = chain
    let account = first
    const asked: string[] = []
    const useAccount = (next: string) => {
      account = next
      listeners.accountsChanged?.forEach((listener) => listener([next]))
    }
    const moveTo = (id: number) => {
      current = id
      listeners.chainChanged?.forEach((listener) => listener(`0x${id.toString(16)}`))
    }
    const provider = {
      isMetaMask: true,
      on: (event: string, listener: (value: unknown) => void) => void (listeners[event] ??= []).push(listener),
      removeListener: () => {},
      request: async ({ method, params }: { method: string; params?: [{ chainId: string }] }) => {
        if (method === 'eth_chainId') return `0x${current.toString(16)}`
        if (method === 'eth_accounts') return refuses ? [] : [account]
        if (method === 'eth_requestAccounts') {
          if (refuses) throw declined
          return [account]
        }
        if (method === 'wallet_requestPermissions') {
          if (refuses) throw declined
          return [{ parentCapability: 'eth_accounts', caveats: [{ type: 'restrictReturnedAccounts', value: [account] }] }]
        }
        if (method === 'eth_sendTransaction') {
          asked.push(account) // and never signs
          throw declined
        }
        if (method === 'wallet_switchEthereumChain') {
          moveTo(Number(params![0].chainId))
          return null
        }
        throw Object.assign(new Error(`${method} is not supported`), { code: 4200 })
      },
    }
    Object.assign(window, { ethereum: provider, moveWalletTo: moveTo, useWalletAccount: useAccount, askedToSign: asked })
  }, { chain, refuses, account })
}
