import { useEffect, useMemo, useRef, useState } from 'react'
import Tesseract from 'tesseract.js'
import './App.css'

const HISTORY_STORAGE_KEY = 'desktop-translator-history'
const GRID_SIZE = 20
const INITIAL_SPEED = 150
const MIN_SPEED = 70
const SPEED_STEP = 4
const BEST_SCORE_KEY = 'pill-snake-best-score'

const INITIAL_SNAKE = [
  { x: 8, y: 10 },
  { x: 7, y: 10 },
  { x: 6, y: 10 },
]

const INITIAL_DIRECTION = { x: 1, y: 0 }

function getCurrentRoute() {
  return window.location.pathname
}

function navigateTo(path, setRoute) {
  window.history.pushState({}, '', path)
  setRoute(path)
}

function App() {
  const [route, setRoute] = useState(getCurrentRoute())

  useEffect(() => {
    const handlePopState = () => setRoute(getCurrentRoute())
    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  if (route === '/translator') {
    return <TranslatorPage onNavigate={setRoute} />
  }

  if (route === '/pill-snake') {
    return <PillSnakePage onNavigate={setRoute} />
  }

  return <HomePage onNavigate={setRoute} />
}

function HomePage({ onNavigate }) {
  return (
    <div className="home-shell">
      <div className="home-card">
        <p className="home-eyebrow">Creative Tools Playground</p>
        <h1 className="home-title">两个工具都保留好了</h1>
        <p className="home-copy">
          现在翻译网页和像素小游戏已经拆开了。你可以从这个首页分别进入，不会再互相覆盖。
        </p>

        <div className="home-grid">
          <button
            className="home-panel"
            onClick={() => navigateTo('/translator', onNavigate)}
          >
            <span className="panel-tag">Tool</span>
            <strong>翻译小窗</strong>
            <p>中英互译、截图识别、粘贴截图、自动复制。</p>
          </button>

          <button
            className="home-panel home-panel-game"
            onClick={() => navigateTo('/pill-snake', onNavigate)}
          >
            <span className="panel-tag">Game</span>
            <strong>药丸贪食蛇</strong>
            <p>像素风白色药丸贪食蛇，支持键盘和屏幕按钮。</p>
          </button>
        </div>
      </div>
    </div>
  )
}

function TranslatorPage({ onNavigate }) {
  const [inputText, setInputText] = useState('')
  const [translatedText, setTranslatedText] = useState('')
  const [imageText, setImageText] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [pastedImageName, setPastedImageName] = useState('')
  const [history, setHistory] = useState([])
  const [copyMessage, setCopyMessage] = useState('')

  const translateText = async (text) => {
    const response = await fetch('http://localhost:8787/translate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text }),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || '翻译失败，请稍后再试。')
    }

    return data.translation
  }

  const addToHistory = (sourceText, resultText, sourceType) => {
    if (!sourceText?.trim() || !resultText?.trim()) return

    setHistory((current) => {
      const nextHistory = [
        {
          id: Date.now(),
          sourceText: sourceText.trim(),
          resultText: resultText.trim(),
          sourceType,
        },
        ...current,
      ].slice(0, 8)

      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(nextHistory))
      return nextHistory
    })
  }

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopyMessage('已复制到剪贴板')
      window.setTimeout(() => setCopyMessage(''), 1800)
    } catch {
      setError('复制失败，请手动选择文字复制。')
    }
  }

  const clearAll = () => {
    setInputText('')
    setTranslatedText('')
    setImageText('')
    setError('')
    setPastedImageName('')
    setCopyMessage('')
  }

  const clearHistory = () => {
    setHistory([])
    localStorage.removeItem(HISTORY_STORAGE_KEY)
  }

  const handleTranslate = async () => {
    if (!inputText.trim()) return

    setLoading(true)
    setError('')

    try {
      const translation = await translateText(inputText)
      setTranslatedText(translation)
      addToHistory(inputText, translation, 'text')
      await copyText(translation)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const processImage = async (file) => {
    if (!file) return

    setLoading(true)
    setImageText('')
    setTranslatedText('')
    setError('')
    setPastedImageName(file.name || 'clipboard-image.png')

    try {
      const {
        data: { text },
      } = await Tesseract.recognize(file, 'eng')

      setImageText(text)
      const translation = await translateText(text)
      setTranslatedText(translation)
      addToHistory(text, translation, 'image')
      await copyText(translation)
    } catch (err) {
      setError(err.message || '识别失败，请换一张更清晰的图片试试。')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const savedHistory = localStorage.getItem(HISTORY_STORAGE_KEY)
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory))
      } catch {
        localStorage.removeItem(HISTORY_STORAGE_KEY)
      }
    }
  }, [])

  useEffect(() => {
    const handlePaste = async (event) => {
      const items = event.clipboardData?.items
      if (!items) return

      for (const item of items) {
        if (item.type.startsWith('image/')) {
          event.preventDefault()
          const file = item.getAsFile()
          await processImage(file)
          break
        }
      }
    }

    window.addEventListener('paste', handlePaste)
    return () => window.removeEventListener('paste', handlePaste)
  }, [])

  const handleKeyDown = async (event) => {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
      event.preventDefault()
      await handleTranslate()
    }
  }

  return (
    <div className="translator-shell">
      <div className="translator-card">
        <div className="page-topbar">
          <button className="back-link" onClick={() => navigateTo('/', onNavigate)}>
            ← 返回首页
          </button>
        </div>

        <div className="toolbar">
          <div>
            <p className="translator-eyebrow">Desktop Translator</p>
            <h1 className="translator-title">翻译小窗</h1>
          </div>
          <div className="toolbar-actions">
            <span className="chip">Cmd + Enter 翻译</span>
            <span className="chip">Cmd + V 粘贴截图</span>
          </div>
        </div>

        <p className="translator-desc">
          更适合日常设计工作的翻译卡片：文字翻译、截图识别、自动复制一次完成。
        </p>

        <div className="translator-section">
          <label className="translator-label">输入要翻译的文字</label>
          <textarea
            className="translator-textarea"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="比如：Thoughtful devices for personal wellbeing"
          />
          <p className="translator-hint">输入后按 `Command + Enter` 也可以直接翻译。</p>
          <div className="translator-actions">
            <button className="translator-button" onClick={handleTranslate}>
              翻译文字
            </button>
            <button className="translator-ghost" onClick={clearAll}>
              一键清空
            </button>
          </div>
        </div>

        <div className="translator-section">
          <label className="translator-label">上传截图识别文字</label>
          <input type="file" accept="image/*" onChange={(e) => processImage(e.target.files?.[0])} />
          <p className="translator-hint">也可以直接截图后按 `Command + V` 粘贴到页面里。</p>
        </div>

        {loading && <p className="translator-status">正在识别图片文字，请稍等...</p>}
        {error && <p className="translator-error">{error}</p>}
        {copyMessage && <p className="translator-success">{copyMessage}</p>}
        {pastedImageName && !loading && (
          <p className="translator-hint">最近处理的图片：{pastedImageName}</p>
        )}

        {imageText && (
          <div className="translator-result">
            <h3>识别出的原文</h3>
            <p>{imageText}</p>
          </div>
        )}

        {translatedText && (
          <div className="translator-result">
            <h3>翻译结果</h3>
            <p>{translatedText}</p>
            <div className="result-actions">
              <button className="translator-small" onClick={() => copyText(translatedText)}>
                复制结果
              </button>
            </div>
          </div>
        )}

        {history.length > 0 && (
          <div className="translator-section">
            <div className="history-header">
              <h3>最近记录</h3>
              <button className="translator-ghost translator-small" onClick={clearHistory}>
                清空记录
              </button>
            </div>
            <div className="history-list">
              {history.map((item) => (
                <div className="history-item" key={item.id}>
                  <p className="history-meta">
                    {item.sourceType === 'image' ? '截图翻译' : '文字翻译'}
                  </p>
                  <p className="history-source">{item.sourceText}</p>
                  <p className="history-result">{item.resultText}</p>
                  <button
                    className="translator-small"
                    onClick={() => copyText(item.resultText)}
                  >
                    复制
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function randomPill(snake) {
  while (true) {
    const candidate = {
      x: Math.floor(Math.random() * GRID_SIZE),
      y: Math.floor(Math.random() * GRID_SIZE),
    }

    const overlapsSnake = snake.some(
      (segment) => segment.x === candidate.x && segment.y === candidate.y,
    )

    if (!overlapsSnake) return candidate
  }
}

function PillSnakePage({ onNavigate }) {
  const [snake, setSnake] = useState(INITIAL_SNAKE)
  const [pill, setPill] = useState(() => randomPill(INITIAL_SNAKE))
  const [direction, setDirection] = useState(INITIAL_DIRECTION)
  const [status, setStatus] = useState('idle')
  const [score, setScore] = useState(0)
  const [bestScore, setBestScore] = useState(0)
  const [speed, setSpeed] = useState(INITIAL_SPEED)

  const directionRef = useRef(direction)
  const statusRef = useRef(status)

  useEffect(() => {
    const savedBest = window.localStorage.getItem(BEST_SCORE_KEY)
    if (savedBest) {
      setBestScore(Number(savedBest) || 0)
    }
  }, [])

  useEffect(() => {
    directionRef.current = direction
  }, [direction])

  useEffect(() => {
    statusRef.current = status
  }, [status])

  const updateBestScore = (nextScore) => {
    setBestScore((current) => {
      if (nextScore <= current) return current
      window.localStorage.setItem(BEST_SCORE_KEY, String(nextScore))
      return nextScore
    })
  }

  const startGame = () => {
    const freshSnake = INITIAL_SNAKE
    setSnake(freshSnake)
    setPill(randomPill(freshSnake))
    setDirection(INITIAL_DIRECTION)
    directionRef.current = INITIAL_DIRECTION
    setScore(0)
    setSpeed(INITIAL_SPEED)
    setStatus('running')
  }

  const togglePause = () => {
    setStatus((current) => {
      if (current === 'running') return 'paused'
      if (current === 'paused') return 'running'
      return current
    })
  }

  const handleGameOver = (finalScore) => {
    updateBestScore(finalScore)
    setStatus('gameover')
  }

  useEffect(() => {
    if (status !== 'running') return

    const intervalId = window.setInterval(() => {
      setSnake((currentSnake) => {
        const currentDirection = directionRef.current
        const currentHead = currentSnake[0]
        const nextHead = {
          x: currentHead.x + currentDirection.x,
          y: currentHead.y + currentDirection.y,
        }

        const hitsWall =
          nextHead.x < 0 ||
          nextHead.x >= GRID_SIZE ||
          nextHead.y < 0 ||
          nextHead.y >= GRID_SIZE

        if (hitsWall) {
          handleGameOver(score)
          return currentSnake
        }

        const nextSnake = [nextHead, ...currentSnake]
        const atePill = nextHead.x === pill.x && nextHead.y === pill.y

        if (!atePill) {
          nextSnake.pop()
        }

        const collidedWithSelf = nextSnake
          .slice(1)
          .some((segment) => segment.x === nextHead.x && segment.y === nextHead.y)

        if (collidedWithSelf) {
          handleGameOver(score)
          return currentSnake
        }

        if (atePill) {
          const nextScore = score + 1
          setScore(nextScore)
          updateBestScore(nextScore)
          setSpeed((current) => Math.max(MIN_SPEED, current - SPEED_STEP))
          setPill(randomPill(nextSnake))
        }

        return nextSnake
      })
    }, speed)

    return () => window.clearInterval(intervalId)
  }, [pill, score, speed, status])

  const setNextDirection = (nextDirection) => {
    const currentDirection = directionRef.current
    const reversing =
      currentDirection.x + nextDirection.x === 0 &&
      currentDirection.y + nextDirection.y === 0

    if (reversing) return

    setDirection(nextDirection)
    directionRef.current = nextDirection

    if (statusRef.current === 'idle') {
      setStatus('running')
    }
  }

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.code === 'Space') {
        event.preventDefault()
        if (statusRef.current === 'idle' || statusRef.current === 'gameover') {
          startGame()
          return
        }
        togglePause()
        return
      }

      const directionMap = {
        ArrowUp: { x: 0, y: -1 },
        ArrowDown: { x: 0, y: 1 },
        ArrowLeft: { x: -1, y: 0 },
        ArrowRight: { x: 1, y: 0 },
      }

      const nextDirection = directionMap[event.key]
      if (!nextDirection) return

      event.preventDefault()
      setNextDirection(nextDirection)
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const board = useMemo(() => {
    const snakeMap = new Map(
      snake.map((segment, index) => [`${segment.x}-${segment.y}`, index]),
    )

    return Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, index) => {
      const x = index % GRID_SIZE
      const y = Math.floor(index / GRID_SIZE)
      const key = `${x}-${y}`
      const snakeIndex = snakeMap.get(key)

      return {
        key,
        isHead: snakeIndex === 0,
        isSnake: snakeIndex !== undefined,
        isPill: pill.x === x && pill.y === y,
      }
    })
  }, [pill, snake])

  const statusLabel = {
    idle: '按空格开始',
    running: '游戏进行中',
    paused: '已暂停',
    gameover: '游戏结束',
  }[status]

  return (
    <div className="game-shell">
      <div className="game-card">
        <div className="page-topbar game-topbar">
          <button className="back-link back-link-game" onClick={() => navigateTo('/', onNavigate)}>
            ← 返回首页
          </button>
        </div>

        <div className="game-header">
          <div>
            <p className="eyebrow">Pixel Mini Game</p>
            <h1 className="game-title">药丸贪食蛇</h1>
            <p className="subtext">
              吃下白色小药丸，身体会变长。撞墙或撞到自己，游戏结束。
            </p>
          </div>

          <div className="score-panel">
            <div className="score-box">
              <span className="score-label">SCORE</span>
              <strong>{score}</strong>
            </div>
            <div className="score-box">
              <span className="score-label">BEST</span>
              <strong>{bestScore}</strong>
            </div>
          </div>
        </div>

        <div className="game-layout">
          <div className="board-panel">
            <div className="status-bar">
              <span className={`status-pill status-${status}`}>{statusLabel}</span>
              <span className="speed-pill">速度 {Math.round((220 - speed) / 10)}</span>
            </div>

            <div className="board">
              {board.map((cell) => (
                <div
                  key={cell.key}
                  className={[
                    'cell',
                    cell.isSnake ? 'cell-snake' : '',
                    cell.isHead ? 'cell-head' : '',
                    cell.isPill ? 'cell-pill' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {cell.isPill && (
                    <div className="pill">
                      <span className="pill-half" />
                    </div>
                  )}
                </div>
              ))}

              {(status === 'idle' || status === 'paused' || status === 'gameover') && (
                <div className="board-overlay">
                  <p className="overlay-title">
                    {status === 'idle' && '准备开吃'}
                    {status === 'paused' && '暂停中'}
                    {status === 'gameover' && '再来一局'}
                  </p>
                  <p className="overlay-copy">
                    {status === 'idle' && '按空格开始，方向键控制移动'}
                    {status === 'paused' && '再按一次空格继续'}
                    {status === 'gameover' && '按空格或点下面按钮重新开始'}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="side-panel">
            <div className="panel-block">
              <h2>操作</h2>
              <ul>
                <li>方向键控制移动</li>
                <li>空格开始或暂停</li>
                <li>每吃一颗药丸，速度会稍微变快</li>
              </ul>
            </div>

            <div className="panel-block">
              <h2>控制台</h2>
              <div className="button-stack">
                <button className="primary-button" onClick={startGame}>
                  {status === 'gameover' ? '重新开始' : '开始游戏'}
                </button>
                <button
                  className="secondary-button"
                  onClick={togglePause}
                  disabled={status === 'idle' || status === 'gameover'}
                >
                  {status === 'paused' ? '继续游戏' : '暂停游戏'}
                </button>
              </div>
            </div>

            <div className="panel-block">
              <h2>方向键</h2>
              <div className="dpad">
                <button onClick={() => setNextDirection({ x: 0, y: -1 })}>↑</button>
                <div className="dpad-row">
                  <button onClick={() => setNextDirection({ x: -1, y: 0 })}>←</button>
                  <button onClick={() => setNextDirection({ x: 0, y: 1 })}>↓</button>
                  <button onClick={() => setNextDirection({ x: 1, y: 0 })}>→</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
