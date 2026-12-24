import { seeded } from '../lib/seeded.ts'
import type { Crowd } from '../sim/crowd.ts'
import { playOut, type Result, type System } from '../sim/simulate.ts'

export type Decision = 'all' | 'part' | 'stay' | 'blank'
export const YOU = 0
export const YOURS = 100_000
export const PART = 40_000
const PEOPLE = 40
const CASH_PERCENT = 35
const OTHERS_LEAVING = 27
const UNIT = 1e6
const USD = 1_000_000n

export type Game = {
  decision: Decision
  result: Result
  /** Your place in the line of an open queue, from 1. Undefined when you did not ask. */
  place: number | undefined
  leavers: number
  /** Where the open queue ran dry: this many were paid in full. */
  paidInFull: number
}
/** What you have in hand and what is still inside, in whole USDC. */
export type Yours = { hand: number; inside: number }

/** Forty invented people and you. `attempt` decides who they are and how fast you are, so no two tries are alike. */
export function play(decision: Decision, attempt: number): Game {
  const random = seeded(attempt * 7919 + 11)
  random()
  const deposits = Array.from({ length: PEOPLE + 1 }, (_, i) => (i === YOU ? BigInt(YOURS) : BigInt(20 + Math.floor(random() * 110)) * 1_000n) * USD)
  const others = Array.from({ length: PEOPLE }, (_, i) => i + 1)
  const line = others.map((i) => ({ i, at: random() })).sort((a, b) => a.at - b.at).slice(0, OTHERS_LEAVING).map(({ i }) => i)
  const asks = decision === 'all' || decision === 'part'
  const place = Math.floor(random() * (OTHERS_LEAVING + 1))
  if (asks) line.splice(place, 0, YOU)
  const staying = others.filter((i) => !line.includes(i))
  const crowd: Crowd = {
    deposits,
    arrivals: [line, []],
    blanks: [[...(decision === 'blank' ? [YOU] : []), ...staying.filter((_, i) => i % 4 === 0)], []],
    keeps: decision === 'part' ? new Map([[YOU, BigInt(YOURS - PART) * USD]]) : undefined,
  }
  const result = playOut(crowd, { cash: CASH_PERCENT, unlock: 2 })
  const { received } = result.rounds[0]!.frames.queue
  const paidInFull = line.filter((i) => received[i] === (i === YOU && decision === 'part' ? PART * UNIT : result.deposits[i])).length
  return { decision, result, place: asks ? place + 1 : undefined, leavers: line.length, paidInFull }
}

export function yours({ result }: Game, round: 0 | 1, system: System): Yours {
  const { received, inside } = result.rounds[round]!.frames[system]
  return { hand: received[YOU]! / UNIT, inside: inside[YOU]! / UNIT }
}

export const wanted = (decision: Decision) => (decision === 'all' ? YOURS : decision === 'part' ? PART : 0)

/** What happened to you, in words. Luck in the queue is called luck, also when it was good for you. */
export function verdict(game: Game): string {
  const { decision, place, leavers, paidInFull } = game
  const share = Math.round(game.result.rounds[0]!.pay * 100)
  if (decision === 'stay' || decision === 'blank') {
    const extra = decision === 'blank' ? ' Your blank move looked like everyone else’s, so nobody could tell that you stayed.' : ''
    return `You kept your nerve while ${leavers} others asked for their money. The open queue left ${leavers - paidInFull} of them short. Parivault paid each of them ${share}%, and a part of that cost went to you.${extra}`
  }
  const hand = yours(game, 0, 'queue').hand
  const line = `You were number ${place} of ${leavers} in the open queue.`
  if (hand >= wanted(decision)) {
    return `${line} You were fast enough and got everything, and ${leavers - paidInFull} people behind you did not. In Parivault speed counts for nothing: you all got ${share}%.`
  }
  if (hand === 0) return `${line} The cash ran out before your turn, so you got nothing. In Parivault you got ${share}%, the same share as everyone who asked.`
  return `${line} The cash ran out on your turn. In Parivault you got ${share}%, the same share as everyone who asked.`
}
