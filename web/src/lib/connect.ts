export const CONNECT_ID = 'connect'

/** The page may offer several wallets, so buttons lead to the choice instead of picking one. */
export const goToConnect = () => document.getElementById(CONNECT_ID)?.scrollIntoView()
