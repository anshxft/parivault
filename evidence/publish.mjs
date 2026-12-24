// Copies the evidence to the folder that the site serves. Usage: node evidence/publish.mjs
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { EVIDENCE, readJson, SERVED } from './lib.mjs'

const { files } = readJson(join(EVIDENCE, 'index.json'))
mkdirSync(SERVED, { recursive: true })
for (const name of readdirSync(SERVED)) rmSync(join(SERVED, name))
for (const name of ['index.json', ...files.filter(({ status }) => status === 'ready').map(({ file }) => file)]) cpSync(join(EVIDENCE, name), join(SERVED, name))
console.log('The site serves the current evidence.')
