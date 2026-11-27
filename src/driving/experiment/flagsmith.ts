import { createFlagsmithInstance } from '@flagsmith/flagsmith'
import type { MissionStopEvent } from '../types'

export type QuizVariant = 'at_the_sign' | 'before_mission'
export type StopEvent = MissionStopEvent

const flagName = 'mission_1_quiz_timing'
export const environmentID = import.meta.env.VITE_FLAGSMITH_ENVIRONMENT_ID || ''
const eventsHost = 'https://events.api.flagsmith.com/'
const eventsURL = eventsHost + 'v1/events'
const exposure = '$flag_exposure'

function storageKey(id: string, name: string) {
  return 'road-rage.flagsmith-event.v1:' + environmentID + ':' + id + ':' + name
}

// The SDK's flushEvents resolves even when its network retries fail. Stage the actual
// SDK envelope on disk before it leaves the SDK buffer. The game outbox then sends
// those same bytes and waits for an HTTP acknowledgement, including after a reload.
async function sdkTransport(url: RequestInfo | URL, options: RequestInit) {
  if (String(url) !== eventsURL) {
    return fetch(url, { ...options, signal: AbortSignal.timeout(2500) })
  }
  const batch: { events: { identifier: string; event: string }[] } = JSON.parse(String(options.body))
  const headers = Object.fromEntries(new Headers(options.headers))
  for (const event of batch.events) {
    const key = storageKey(event.identifier, event.event)
    if (localStorage.getItem(key) === null) {
      localStorage.setItem(key, JSON.stringify({ headers, body: JSON.stringify({ events: [event] }) }))
    }
  }
  return new Response(null, { status: 202 })
}

export function quizFlagsmith() {
  let ready: Promise<ReturnType<typeof createFlagsmithInstance>> | undefined

  function connect(id: string) {
    if (!ready) {
      const sdk = createFlagsmithInstance()
      ready = sdk.init({
        environmentID, identity: id, enableEvents: true,
        eventProcessorConfig: { eventsApiUrl: eventsHost, flushInterval: 0 },
        fetch: sdkTransport,
      }).then(() => sdk).catch(error => {
        ready = undefined
        throw error
      })
    }
    return ready
  }

  return {
    async assign(id: string): Promise<QuizVariant | null> {
      if (!environmentID) return null
      const sdk = await connect(id)
      const candidate = sdk.getAllFlags()[flagName]
      if (!candidate?.enabled || !candidate.experiment?.inExperiment ||
        (candidate.value !== 'at_the_sign' && candidate.value !== 'before_mission')) return null
      // Reading the experiment flag records the exposure for the identified participant.
      sdk.getExperimentFlag(flagName)
      await sdk.flushEvents()
      if (!localStorage.getItem(storageKey(id, exposure))) return null
      return candidate.value
    },
    async track(id: string, event: StopEvent | 'enrolled') {
      const name = event === 'enrolled' ? exposure : 'mission1_' + event
      const key = storageKey(id, name)
      let staged = localStorage.getItem(key)
      if (staged === null && event !== 'enrolled') {
        const sdk = await connect(id)
        sdk.trackEvent(name, { identifier: id })
        await sdk.flushEvents()
        staged = localStorage.getItem(key)
      }
      if (staged === 'sent') return
      if (staged === null) throw Error('Flagsmith event has not been staged')
      const { headers, body } = JSON.parse(staged)
      const response = await fetch(eventsURL, {
        method: 'POST', headers, body, keepalive: true, signal: AbortSignal.timeout(5000),
      })
      if (!response.ok) throw Error('Flagsmith event delivery failed')
      localStorage.setItem(key, 'sent')
    },
  }
}
