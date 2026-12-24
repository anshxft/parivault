import { App } from './App'
import { Providers } from './Providers'

/** The real fund. */
export default function Live() {
  return (
    <Providers>
      <App />
    </Providers>
  )
}
