import { createServer } from 'vite'

export async function startFixtureServer(): Promise<{ url: string; close: () => Promise<void> }> {
  const server = await createServer({
    configFile: false,
    server: { host: '127.0.0.1', port: 0, hmr: false },
    logLevel: 'error'
  })
  await server.listen()

  const url = server.resolvedUrls?.local[0]
  if (!url) {
    await server.close()
    throw new Error('Vite fixture server did not expose a local URL')
  }

  return { url, close: () => server.close() }
}