import { useEffect, useRef, useState } from 'react'
import { t } from '../../i18n'
import { wishTarget, wishYear } from '../../utils/wishes'
import { useCookieConsent } from '../layout/CookieConsent'
import { SkyFx } from './skyFx'
import './wishes.css'

// Secondes avant minuit (Noël ou Nouvel An, heure de Douala) ; 0 une fois la fête arrivée.
// midnight : minuit simulé (?minuit=test), sinon le vrai.
function useSecondsLeft(theme, midnight) {
  const compute = () => Math.max(0, Math.ceil(((midnight ?? wishTarget(theme)) - Date.now()) / 1000))
  const [left, setLeft] = useState(compute)
  useEffect(() => {
    setLeft(compute())
    const timer = setInterval(() => setLeft(compute()), 250)
    return () => clearInterval(timer)
  }, [theme, midnight]) // eslint-disable-line react-hooks/exhaustive-deps
  return left
}

export function CountdownChip({ theme, midnight }) {
  const left = useSecondsLeft(theme, midnight)
  const year = wishYear()
  const noel = theme === 'noel'
  if (left === 0) return <span className="lv-chip">{noel ? t('Joyeux Noël ! 🎄') : t('Bonne année {year} ! 🎆', { year })}</span>
  const d = Math.floor(left / 86400)
  const h = Math.floor((left % 86400) / 3600)
  const m = Math.floor((left % 3600) / 60)
  const time = d > 0 ? t('{d} j {h} h', { d, h }) : h > 0 ? `${h} h ${m} min` : `${m} min ${left % 60} s`
  return <span className="lv-chip">{noel ? t('Plus que {time} avant Noël', { time }) : t('Plus que {time} avant {year}', { time, year })}</span>
}

// Compte à rebours plein écran des dix dernières secondes de l'année.
function MidnightOverlay({ sky, midnight }) {
  const left = useSecondsLeft('nouvel_an', midnight)
  const previous = useRef(left)
  const [celebrate, setCelebrate] = useState(false)
  useEffect(() => {
    if (sky.current) sky.current.fireworkEvery = left === 0 ? 14 : 90
    const justPassed = previous.current > 0 && left === 0
    previous.current = left
    if (!justPassed) return undefined
    setCelebrate(true)
    for (let i = 0; i < 6; i++) sky.current?.burst()
    return undefined
  }, [left, sky])
  useEffect(() => {
    if (!celebrate) return undefined
    const timer = setTimeout(() => setCelebrate(false), 2600)
    return () => clearTimeout(timer)
  }, [celebrate])
  if (!celebrate && (left === 0 || left > 10)) return null
  return (
    <div className={`lv-countdown ${celebrate ? 'final' : ''}`}>
      <small>{t('Douala · 31 décembre')}</small>
      <b key={celebrate ? 'final' : left}>{celebrate ? t('Bonne année {year} !', { year: wishYear() }) : left}</b>
    </div>
  )
}

const BULBS = ['#D7263D', '#F5C451', '#1E8E5A', '#6C4BF4', '#FF7A3D', '#4FC3F7']
const STREAMERS = ['#F5C451', '#E2397E', '#6C4BF4', '#FF7A3D', '#FFF8EC']

// Guirlande lumineuse (Noël) ou serpentins et fanions (Nouvel An), à la largeur de l'écran.
function TopDeco({ theme }) {
  const ref = useRef(null)
  const [width, setWidth] = useState(400)
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])

  const steps = (from, size) => Array.from({ length: Math.max(0, Math.ceil((width - from) / size)) }, (_, i) => from + i * size)
  return (
    <div ref={ref} className="lv-deco" aria-hidden="true">
      <svg viewBox={`0 0 ${width} 64`}>
        {theme === 'noel' ? (
          <>
            <path d={`M0 4${steps(0, 90).map((x) => ` Q${x + 45} 46 ${x + 90} 4`).join('')}`} fill="none" stroke="#1E3A2A" strokeWidth="2" />
            {steps(11, 22.5).map((x, i) => {
              const p = (x % 90) / 90
              const y = 4 + 84 * p * (1 - p)
              const color = BULBS[i % BULBS.length]
              return (
                <g key={x}>
                  <rect x={x - 3} y={y - 1} width="6" height="5" fill="#2B2B2B" rx="1" />
                  <ellipse cx={x} cy={y + 11} rx="5" ry="8" fill={color} className="lv-bulb" style={{ animationDelay: `${-(i % 4) * 0.4}s`, filter: `drop-shadow(0 0 6px ${color})` }} />
                </g>
              )
            })}
          </>
        ) : (
          <>
            {steps(10, 38).map((x, i) => (
              <path
                key={x}
                d={`M${x} 0${Array.from({ length: Math.ceil((30 + ((i * 37) % 34)) / 12) }, (_, k) => ` q${k % 2 ? 7 : -7} 6 0 12`).join('')}`}
                fill="none"
                stroke={STREAMERS[i % STREAMERS.length]}
                strokeWidth="3"
                strokeLinecap="round"
                className="lv-streamer"
                style={{ animationDelay: `${-(i % 5) * 0.6}s` }}
              />
            ))}
            {steps(0, 70).map((x, i) => (
              <path key={x} d={`M${x} 2 l18 0 l-9 16z`} fill={i % 2 ? '#E2397E' : '#F5C451'} />
            ))}
          </>
        )}
      </svg>
    </div>
  )
}

// Décor de fête commun aux pages des liens de vœux. overlay : feuille ou message par-dessus.
export default function FestivePage({ theme = 'noel', midnight, overlay, children }) {
  const canvas = useRef(null)
  const sky = useRef(null)
  const consent = useCookieConsent()
  useEffect(() => {
    sky.current = new SkyFx(canvas.current, theme)
    return () => sky.current.destroy()
  }, [theme])

  // Nouvel An : toucher le ciel lance une fusée.
  function launch(event) {
    if (theme !== 'nouvel_an' || event.target.closest('button,a,input,textarea,label,.lv-card,.lv-sheet')) return
    sky.current?.burst(event.clientX * sky.current.dpr, event.clientY * sky.current.dpr)
  }

  return (
    <div className={`lv ${theme === 'noel' ? 'noel' : 'ny'} ${consent ? '' : 'lv-cookies'}`} onPointerDown={launch}>
      <canvas ref={canvas} className="lv-sky" aria-hidden="true" />
      <TopDeco theme={theme} />
      <main className="lv-scroll">
        <div className="lv-wrap">{children}</div>
      </main>
      {overlay}
      {theme === 'nouvel_an' && <MidnightOverlay sky={sky} midnight={midnight} />}
    </div>
  )
}
