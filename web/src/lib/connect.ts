export const CONNECT_ID = 'connect'

/** Connect was pressed before the wallet code had arrived. */
let asked = false
/** Called once the choice is on the page. */
export const answerConnect = () => {
  if (asked) goToConnect()
}

/** The page may offer several wallets, so buttons lead to the choice instead of picking one. */
export const goToConnect = () => {
  const section = document.getElementById(CONNECT_ID)
  asked = !section
  section?.scrollIntoView()
  section?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
}
