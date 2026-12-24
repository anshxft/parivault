import { tidy, type Setup } from './crowd.ts'
import { simulate } from './simulate.ts'

/** Off the main thread, because ten thousand people take a moment. */
self.onmessage = ({ data }: MessageEvent<Setup>) => {
  self.postMessage(simulate(tidy(data)))
}
