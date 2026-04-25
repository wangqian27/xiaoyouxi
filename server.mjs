import { createServer } from 'node:http'

function containsChinese(text) {
  return /[\u3400-\u9fff]/.test(text)
}

function getLanguagePair(text) {
  return containsChinese(text) ? 'zh-CN|en' : 'en|zh-CN'
}

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Content-Type': 'application/json; charset=utf-8',
  })
  response.end(JSON.stringify(data))
}

const server = createServer(async (request, response) => {
  if (request.method === 'OPTIONS') {
    return sendJson(response, 204, {})
  }

  if (request.method === 'GET' && request.url === '/health') {
    return sendJson(response, 200, {
      ok: true,
      provider: 'MyMemory',
    })
  }

  if (request.method === 'POST' && request.url === '/translate') {
    let rawBody = ''
    for await (const chunk of request) {
      rawBody += chunk
    }

    try {
      const { text } = JSON.parse(rawBody || '{}')

      if (!text || !text.trim()) {
        return sendJson(response, 400, {
          error: '请输入要翻译的内容。',
        })
      }

      const languagePair = getLanguagePair(text)
      const url = new URL('https://api.mymemory.translated.net/get')
      url.searchParams.set('q', text)
      url.searchParams.set('langpair', languagePair)
      url.searchParams.set('de', 'demo@example.com')

      const apiResponse = await fetch(url)
      const result = await apiResponse.json()

      if (!apiResponse.ok) {
        throw new Error('翻译服务暂时不可用。')
      }

      const translatedText = result?.responseData?.translatedText?.trim()

      return sendJson(response, 200, {
        translation: translatedText || '翻译失败，请稍后再试。',
        languagePair,
      })
    } catch (error) {
      console.error(error)
      return sendJson(response, 500, {
        error: '翻译接口调用失败，请检查网络连接。',
      })
    }
  }

  return sendJson(response, 404, {
    error: 'Not Found',
  })
})

server.listen(8787, () => {
  console.log('Translation server running on http://localhost:8787')
})
