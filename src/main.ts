import { registerSW } from 'virtual:pwa-register'
import { inputLabel } from './input'
import './style.css'

// 開発環境の動作確認画面。アプリ本体を作るときに置き換える。
const app = document.querySelector<HTMLElement>('#app')!
app.innerHTML = `
  <h1>開発環境の動作確認</h1>
  <dl>
    <div><dt>起動方法</dt><dd id="mode"></dd></div>
    <div><dt>画面サイズ</dt><dd id="size"></dd></div>
    <div><dt>オフライン</dt><dd id="offline">準備中</dd></div>
    <div><dt>入力</dt><dd id="input">下の枠に触れてください</dd></div>
  </dl>
  <div id="pad" aria-label="入力テスト用の枠">指または Apple Pencil で触れる</div>
`

const set = (id: string, text: string) => {
  document.getElementById(id)!.textContent = text
}

const showMode = () =>
  set('mode', matchMedia('(display-mode: standalone)').matches ? 'ホーム画面のアプリ' : 'ブラウザ')
const showSize = () => set('size', `${innerWidth} × ${innerHeight}`)
showMode()
showSize()
addEventListener('resize', showSize)

const pad = document.getElementById('pad')!
const showInput = (e: PointerEvent) =>
  set('input', `${inputLabel(e.pointerType)}（筆圧 ${e.pressure.toFixed(2)}）`)
pad.addEventListener('pointerdown', showInput)
pad.addEventListener('pointermove', showInput)

if ('serviceWorker' in navigator) {
  registerSW({ immediate: true, onRegisterError: () => set('offline', '登録に失敗') })
  if (import.meta.env.PROD) {
    void navigator.serviceWorker.ready.then(() => set('offline', '利用可能'))
  } else {
    set('offline', '開発中は無効')
  }
} else {
  set('offline', '非対応')
}
