import { Capacitor } from '@capacitor/core'
import {
  calendarScopes,
  fetchGoogleAccount,
  googleClientId,
} from './google-calendar'

export const isIOS = Capacitor.getPlatform() === 'ios'
export const googleAvailable =
  !!googleClientId && (!isIOS || !!import.meta.env.VITE_IOS_GOOGLE_CLIENT_ID)

async function initialize() {
  const { GoogleSignIn } = await import('@capawesome/capacitor-google-sign-in')
  await GoogleSignIn.initialize({
    clientId: googleClientId!,
    scopes: calendarScopes,
  })
  return GoogleSignIn
}

let plugin: ReturnType<typeof initialize> | undefined

export async function connectIOS(reconnect: boolean) {
  const google = await (plugin ??= initialize())
  // authorize can present consent UI. Only call it from a user action.
  const { accessToken } = reconnect
    ? await google.authorize({ scopes: calendarScopes })
    : await google.signIn()
  if (!accessToken) throw new Error('Missing Google access token')
  const account = await fetchGoogleAccount(accessToken)
  return {
    account,
    token: { value: accessToken, expiresAt: Date.now() + 55 * 60_000 },
  }
}

export async function disconnectIOS() {
  const google = await (plugin ??= initialize())
  await google.signOut()
}
