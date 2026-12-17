import { defineConfig, loadEnv } from 'vite'
import { tanstackStart } from '@tanstack/react-start/plugin/vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'NEXT_PUBLIC_GOOGLE_CLIENT_ID')
  return {
    resolve: { tsconfigPaths: true },
    environments: {
      client: {
        define: {
          'process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID': JSON.stringify(
            env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '',
          ),
        },
      },
    },
    plugins: [tanstackStart({ srcDirectory: 'src/start' }), react()],
  }
})
