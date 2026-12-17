import { writeFileSync } from 'node:fs'
import { loadEnv } from 'vite'

const env = loadEnv('ios', process.cwd(), [
  'VITE_',
  'NEXT_PUBLIC_GOOGLE_CLIENT_ID',
])
const id = env.VITE_IOS_GOOGLE_CLIENT_ID
if (
  id &&
  (!/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id) ||
    !env.NEXT_PUBLIC_GOOGLE_CLIENT_ID)
) {
  throw new Error('Configure both the iOS and web Google OAuth client IDs.')
}
if (env.VITE_API_ORIGIN) {
  const api = new URL(env.VITE_API_ORIGIN)
  if (api.protocol !== 'https:' || api.origin !== env.VITE_API_ORIGIN)
    throw new Error('Use a bare HTTPS API origin for iOS.')
}
if (!id) console.warn('No iOS OAuth client ID. Building guest mode.')
if (!env.VITE_API_ORIGIN)
  console.warn('No HTTPS API origin. Native server sync is disabled.')
writeFileSync(
  'ios/App/Google.local.xcconfig',
  'GOOGLE_CLIENT_PREFIX = ' + (id?.split('.')[0] || 'unconfigured') + '\n',
)
