import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'my-claude-code-token-usage',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

const SURFACES = ['terminal', 'desktop', 'vscode', 'mobile'] as const

test('使用率と利用枠を表示し、測定のたびに更新する', async ($, on) => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text', text: /— \/ 200k/ })).toBeDefined()
    await ui.unmount()
  }

  await $.session.measure({
    context: { tokens: 130000, window: 200000, percent: 65 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: 85.5, resetsAt: '2026-12-25T10:05:00Z' },
      { kind: 'seven_day', percentUsed: 0, resetsAt: '2026-12-30T10:05:00Z' },
    ],
    changed: ['context', 'rateLimits'],
  })

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })
    for (const label of [/^コンテキスト$/, /^5時間枠$/, /^7日間枠$/]) {
      expect((await ui.find({ type: 'Text', text: label }))?.props.color).toBe('inactive')
    }
    const context = await ui.find({ type: 'Text', text: /^65% \(130k \/ 200k\)$/ })
    const high = await ui.find({ type: 'Text', text: /^85%/ })
    const low = await ui.find({ type: 'Text', text: /^0%$/ })
    expect(low).toBeDefined()
    const at = new Date('2026-12-25T10:05:00Z')
    expect(high?.text).toBe(`85% (〜${at.getHours()}:05)`)
    expect(context?.props.color).toBe('warning')
    expect(high?.props.color).toBe('error')
    expect(low?.props.color).toBe('inactive')
    expect(await ui.find({ type: 'Button' })).toBeUndefined()
    await ui.unmount()
  }
})

test('自動コンパクトのウィンドウを分母にする', async ($, on) => {
  let rawMaxTokens = 200000
  on('session.usage', (_, e) => {
    expect(e.breakdown).toBe('summary')

    return {
      value: {
        startedAt: 0,
        context: { window: 1000000, breakdown: { rawMaxTokens } },
        rateLimits: [],
      },
    } as never
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))

  // モデルの上限が同じまま変わっても、次の計測で追いつく
  for (const size of [200000, 400000]) {
    rawMaxTokens = size
    await $.session.measure({
      context: { tokens: 56778, window: 1000000, percent: 5 },
      rateLimits: [],
      changed: ['context'],
    })
  }

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Text', text: /^14% \(57k \/ 400k\)$/ })).toBeDefined()
    await ui.unmount()
  }

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^██░{10}$/ })).toBeDefined()
  await ui.unmount()
})

test('7日間枠のリセットは60%から日付つきで出る', async ($, on) => {
  on('session.usage', () => ({
    value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] },
  }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  const at = new Date('2026-12-30T10:05:00Z')
  const reset = ` (〜${at.getMonth() + 1}/${at.getDate()} ${at.getHours()}:05)`

  for (const [percentUsed, expected] of [
    [59.9, '59%'],
    [60, `60%${reset}`],
  ] as const) {
    await $.session.measure({
      context: { window: 200000 },
      rateLimits: [{ kind: 'seven_day', percentUsed, resetsAt: '2026-12-30T10:05:00Z' }],
      changed: ['rateLimits'],
    })
    const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
    expect((await ui.find({ type: 'Text', text: /^(59|60)%/ }))?.text).toBe(expected)
    await ui.unmount()
  }
})
