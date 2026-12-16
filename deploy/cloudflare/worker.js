import download from '../../.work/cloudflare/download.json' with { type: 'json' }

// Pipe one part at a time. The whole offline player is close to the Worker
// memory limit. A failed read aborts the download instead of saving a partial file.
async function sendFile(assets, url, writable) {
  try {
    for (const path of download.parts) {
      const part = await assets.fetch(new URL(path, url))
      if (part.status !== 200 || !part.body) throw Error('Missing download part ' + path)
      await part.body.pipeTo(writable, { preventClose: true })
    }
    await writable.close()
  } catch (error) {
    await writable.abort(error)
  }
}

export default {
  fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/_offline/')) return new Response(null, { status: 404 })
    if (url.pathname !== '/Emberfall.html') return env.ASSETS.fetch(request)
    if (request.method !== 'GET' && request.method !== 'HEAD')
      return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } })
    const headers = {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': 'attachment; filename="Emberfall.html"',
      'Content-Length': String(download.size),
      'Cache-Control': 'no-store, no-transform',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
    }
    if (request.method === 'HEAD') return new Response(null, { headers })
    const { readable, writable } = new FixedLengthStream(download.size)
    ctx.waitUntil(sendFile(env.ASSETS, url, writable))
    return new Response(readable, { headers })
  },
}
