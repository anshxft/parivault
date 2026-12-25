export const CONNECT_ID = 'connect'

/** The page may offer several wallets, so buttons lead to the choice instead of picking one. */
export const goToConnect = () => {
  const section = document.getElementById(CONNECT_ID)
  section?.scrollIntoView()
  section?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
}
