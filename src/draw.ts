export type C = CanvasRenderingContext2D
export type Fill = string | CanvasGradient

export function ell(c: C, x: number, y: number, rx: number, ry: number, fill: Fill, rot = 0) {
  c.beginPath()
  c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2)
  c.fillStyle = fill
  c.fill()
}

export function rr(c: C, x: number, y: number, w: number, h: number, r: number | number[], fill: Fill) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  c.fillStyle = fill
  c.fill()
}

export function poly(c: C, pts: number[], fill: Fill) {
  c.beginPath()
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.closePath()
  c.fillStyle = fill
  c.fill()
}

export function line(c: C, pts: number[], color: string, w: number) {
  c.beginPath()
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.strokeStyle = color
  c.lineWidth = w
  c.lineCap = c.lineJoin = 'round'
  c.stroke()
}

export function star(c: C, x: number, y: number, r: number, fill: Fill, n = 5, inner = 0.48) {
  const p: number[] = []
  for (let i = 0; i < n * 2; i++) {
    const a = (i * Math.PI) / n - Math.PI / 2
    const q = i % 2 ? r * inner : r
    p.push(x + Math.cos(a) * q, y + Math.sin(a) * q)
  }
  poly(c, p, fill)
}

export function flower(c: C, x: number, y: number, r: number, fill: Fill, mid: string) {
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2
    ell(c, x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.48, r * 0.48, fill)
  }
  ell(c, x, y, r * 0.28, r * 0.28, mid)
}

export function face(c: C, x: number, y: number, s = 1, ink = '#5b3a35', sleepy = false) {
  if (sleepy) {
    for (const k of [-1, 1]) {
      c.beginPath()
      c.arc(x + k * 13 * s, y - 1 * s, 4 * s, 0.15 * Math.PI, 0.85 * Math.PI)
      c.strokeStyle = ink
      c.lineWidth = 2 * s
      c.lineCap = 'round'
      c.stroke()
    }
  } else {
    for (const k of [-1, 1]) {
      ell(c, x + k * 13 * s, y, 3 * s, 3.7 * s, ink)
      ell(c, x + k * 13 * s + 1 * s, y - 1.4 * s, 1.1 * s, 1.1 * s, '#fff')
    }
  }
  ell(c, x - 21 * s, y + 6 * s, 4.5 * s, 2.8 * s, 'rgba(255,110,130,.5)')
  ell(c, x + 21 * s, y + 6 * s, 4.5 * s, 2.8 * s, 'rgba(255,110,130,.5)')
  c.beginPath()
  c.arc(x - 2.6 * s, y + 4 * s, 2.6 * s, 0, Math.PI)
  c.arc(x + 2.6 * s, y + 4 * s, 2.6 * s, Math.PI, 0, true)
  c.strokeStyle = ink
  c.lineWidth = 1.7 * s
  c.stroke()
}
