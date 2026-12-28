const LABELS: Record<string, string> = {
  touch: '指',
  pen: 'Apple Pencil',
  mouse: 'マウス / トラックパッド',
}

export function inputLabel(pointerType: string): string {
  return LABELS[pointerType] ?? '不明'
}
