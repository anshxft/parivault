import { Component, type ReactNode } from 'react'
import { Button } from './Button'
import { Mark } from './Mark'

/** What stands in for a page that could not be downloaded or drawn. Without it the visitor would see an empty window. */
export class PageGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? <NotOpened /> : this.props.children
  }
}

function NotOpened() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center px-5 py-24 sm:px-8">
      <Mark className="w-10" />
      <h1 className="title mt-8">This page did not open</h1>
      <p role="alert" className="mt-5 max-w-[48ch] text-lg leading-relaxed">The connection may have dropped. Check it, then try again.</p>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
        <Button onClick={() => window.location.reload()}>Try again</Button>
        <a href="#" className="py-2 font-medium underline underline-offset-4">Go to the home page</a>
      </div>
    </main>
  )
}
