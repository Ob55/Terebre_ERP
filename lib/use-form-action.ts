'use client'

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from 'react'

// Like useActionState, but submits through onSubmit instead of <form action>.
// React 19 resets a <form action> once the action finishes, even when it returns an error,
// which wipes what the user typed. With this hook the inputs stay; pass resetOnOk to clear
// the form after a success (for "post another" forms).
export function useFormAction<S>(
  fn: (state: Awaited<S>, f: FormData) => S | Promise<S>,
  opts: { resetOnOk?: boolean } = {},
) {
  const [state, dispatch, pending] = useActionState<S, FormData>(fn, null as Awaited<S>)
  const form = useRef<HTMLFormElement | null>(null)

  useEffect(() => {
    if (opts.resetOnOk && (state as { ok?: unknown } | null)?.ok) form.current?.reset()
  }, [state, opts.resetOnOk])

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    form.current = e.currentTarget
    const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLElement | null
    const fd = new FormData(e.currentTarget, submitter)
    startTransition(() => dispatch(fd))
  }

  return [state, onSubmit, pending] as const
}
