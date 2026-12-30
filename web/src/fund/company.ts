/** How much company a move has in the open round. Worked out only from what everybody can see. */
export type Company = { level: 'alone' | 'few' | 'several'; title: string; text: string }

/** `others` are the wallets that moved in this round, without the one that is asking. */
export function companyOf(others: number, minCrowd: number): Company {
  if (others <= 0) {
    return {
      level: 'alone',
      title: 'No other wallet has moved in this round',
      text: 'Your amount is encrypted. But if nobody joins you, the council could work it out later, from the cash left after two closes. You are better hidden once others have moved.',
    }
  }
  const who = others === 1 ? '1 other wallet has' : `${others} other wallets have`
  if (others < minCrowd) {
    return {
      level: 'few',
      title: `${who} moved in this round`,
      text: 'That is little cover. Nobody can see which way they moved, so they may all have sent blanks. More people hide you better.',
    }
  }
  return {
    level: 'several',
    title: `${who} moved in this round`,
    text: 'That is better cover, not a guarantee. One person can use several wallets, and some of these moves may be blanks.',
  }
}
