import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'
import { fetchInTime, inTime, NoAnswer } from '../src/lib/patience.ts'

const server = createServer((request, response) => {
  if (request.url === '/silent') return
  response.writeHead(200, { 'content-type': 'text/plain' })
  if (request.url === '/stalls') { response.write('half'); return } // and never the rest
  response.end('all of it')
})
let home = ''
const text = (response: Response) => response.text()

before(async () => {
  await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready))
  home = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  Object.assign(globalThis, { location: { href: home } })
})
after(() => { server.closeAllConnections(); server.close() })

test('an answer in time is handed over', async () => {
  assert.equal(await fetchInTime(`${home}/`, 2_000, text), 'all of it')
})
test('a server that says nothing, or stops halfway, is given up on', async () => {
  await assert.rejects(fetchInTime(`${home}/silent`, 80, text), NoAnswer)
  await assert.rejects(fetchInTime(`${home}/stalls`, 80, text), NoAnswer)
})
test('a caller that no longer wants the answer is not told that it was late', async () => {
  const caller = new AbortController()
  const asked = fetchInTime(`${home}/silent`, 2_000, text, { signal: caller.signal })
  caller.abort()
  await assert.rejects(asked, (error: Error) => error.name === 'AbortError')
  await assert.rejects(fetchInTime(`${home}/`, 2_000, text, { signal: caller.signal }), (error: Error) => error.name === 'AbortError')
})
test('an answer that never comes is no longer waited for, and one that fails says why', async () => {
  assert.equal(await inTime(Promise.resolve(7), 1_000, 'Zama'), 7)
  await assert.rejects(inTime(new Promise(() => undefined), 30, 'Zama'), (error: Error) => error instanceof NoAnswer && /Zama did not answer/.test(error.message))
  await assert.rejects(inTime(Promise.reject(new Error('refused')), 1_000, 'Zama'), /refused/)
})
