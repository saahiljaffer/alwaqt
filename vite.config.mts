import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode, isSsrBuild }) => {
  const env = loadEnv(mode, process.cwd(), 'NEXT_PUBLIC_GOOGLE_CLIENT_ID')
  return {
    resolve: { tsconfigPaths: true },
    server: { port: 3001, strictPort: true },
    preview: { port: 3001, strictPort: true },
    build: {
      outDir: isSsrBuild ? 'dist/api' : 'dist/web',
      copyPublicDir: !isSsrBuild,
    },
    ssr: { noExternal: ['dayjs'] },
    define: isSsrBuild
      ? {}
      : {
          'process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID': JSON.stringify(
            env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '',
          ),
        },
    plugins: isSsrBuild ? [] : [react()],
  }
})
