import { Client } from '@stomp/stompjs'
import { apiBaseUrl } from '../../core/config'
import type { VehicleLivePatch } from './gps.live'

type Handler = (body: VehicleLivePatch) => void

function stompBrokerUrl(httpBase: string): string {
  const url = new URL(httpBase.endsWith('/') ? httpBase : `${httpBase}/`)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = '/ws'
  url.search = ''
  url.hash = ''
  return url.toString().replace(/\/$/, '')
}

/** Live vehicle positions via native STOMP WebSocket (no SockJS / unload listeners). */
export function subscribeOrgVehicles(organisationId: string, onMessage: Handler) {
  const client = new Client({
    brokerURL: stompBrokerUrl(apiBaseUrl),
    reconnectDelay: 4000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,
    onConnect: () => {
      client.subscribe(`/topic/org.${organisationId}.vehicles`, (msg) => {
        try {
          onMessage(JSON.parse(msg.body) as VehicleLivePatch)
        } catch {
          /* ignore malformed frames */
        }
      })
    },
  })
  client.activate()
  return () => {
    void client.deactivate()
  }
}
