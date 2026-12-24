import { test as base, expect, type Page } from '@playwright/test'

/** Fails a test when the page throws. Outside servers do not answer, so results do not depend on their mood. */
export const test = base.extend<{ offline: boolean }>({
  offline: [true, { option: true }],
  page: async ({ page, offline, baseURL }, use) => {
    const thrown: string[] = []
    page.on('pageerror', (error) => thrown.push(error.message))
    if (offline) await page.route((url) => !url.href.startsWith(baseURL!) && url.protocol.startsWith('http'), (route) => route.abort())
    await use(page)
    expect(thrown, 'errors thrown by the page').toEqual([])
  },
})
export { expect }

/** A wallet that lives in the page and signs nothing. `answers` decides how it reacts. */
export async function installWallet(page: Page, { chain, refuses = false }: { chain: number; refuses?: boolean }) {
  await page.addInitScript(({ chain, refuses }) => {
    const account = '0x70997970c51812dc3a010c7d01b50e0d17dc79c8'
    const declined = Object.assign(new Error('User rejected the request.'), { code: 4001 })
    const listeners: Record<string, ((value: unknown) => void)[]> = {}
    let current = chain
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
        if (method === 'wallet_switchEthereumChain') {
          // The first request comes with connecting. This wallet stays where it is until it is asked again.
          if (!(window as { maySwitch?: boolean }).maySwitch) throw declined
          current = Number(params![0].chainId)
          listeners.chainChanged?.forEach((listener) => listener(params![0].chainId))
          return null
        }
        throw Object.assign(new Error(`${method} is not supported`), { code: 4200 })
      },
    }
    Object.assign(window, { ethereum: provider })
  }, { chain, refuses })
}
