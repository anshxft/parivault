import { useSyncExternalStore } from 'react'

const KEY = 'parivault:calm'
const listeners = new Set<() => void>()

/** Whether somebody stopped the pictures that move by themselves. Kept in this browser, so it has to be said once. */
let calm = read()
show()

function read(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false // some browsers block storage
  }
}
/** For the movements that live in index.css. */
function show() {
  document.documentElement.toggleAttribute('data-calm', calm)
}

export function setCalm(next: boolean) {
  calm = next
  show()
  try {
    localStorage.setItem(KEY, next ? '1' : '0')
  } catch {
    // It still holds until the page is closed.
  }
  listeners.forEach((listener) => listener())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
export const useCalm = () => useSyncExternalStore(subscribe, () => calm)
