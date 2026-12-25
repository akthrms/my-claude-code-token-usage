import { atom, read, update } from 'claude-code'
import type { Register, SessionContextUsage, SessionRateLimit } from 'claude-code'

import type { Limit, Usage } from '../types'

const WARN_AT = 60
const HIGH_AT = 80

const usage = atom({ plugin: 'my-claude-code-token-usage', key: 'usage' } as const, null, {
  shape: 'usage-3',
})

const LABELS: Record<string, string> = {
  five_hour: '5時間枠',
  seven_day: '7日間枠',
  spend_limit: '利用上限',
}

const labelOf = (kind: string) => LABELS[kind] ?? kind

const GRAY = 'inactive'

// 余裕があるうちは数値もバーもグレーにする
const colorOf = (percent: number) =>
  percent >= HIGH_AT ? 'error' : percent >= WARN_AT ? 'warning' : GRAY

const short = (n: number) =>
  n >= 1_000_000
    ? `${Number((n / 1_000_000).toFixed(1))}M`
    : n >= 1000
      ? `${Math.round(n / 1000)}k`
      : `${n}`

// 使用率が高い枠にだけ付ける。5時間枠は時刻だけで足り、ほかは日付も要る
const resetText = (limit: Limit) => {
  if (limit.percent < WARN_AT || limit.resetsAt === null) {
    return ''
  }

  const at = new Date(limit.resetsAt)

  if (Number.isNaN(at.getTime())) {
    return ''
  }

  const time = `${at.getHours()}:${`${at.getMinutes()}`.padStart(2, '0')}`
  const date = limit.kind === 'five_hour' ? '' : `${at.getMonth() + 1}/${at.getDate()} `

  return ` (〜${date}${time})`
}

const toUsage = (from: {
  context: SessionContextUsage
  rateLimits: SessionRateLimit[]
}): Usage => ({
  tokens: from.context.tokens ?? null,
  percent: from.context.percent ?? null,
  window: from.context.window,
  limits: from.rateLimits.map(one => ({
    kind: one.kind,
    // 切り捨てて、表示と色の境目をずらさない
    percent: Math.floor(one.percentUsed),
    resetsAt: one.resetsAt ?? null,
  })),
})

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    // 会話の途中で読み込まれても、次の応答を待たずに表示する
    const now = toUsage(await $.session.usage())
    await update($, usage, () => now)

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    await update($, usage, () => toUsage(e))

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const now = await read($, usage)

    if (e.props.hasSurvey || now === null) {
      return next(e)
    }

    const { Box, Text } = $.ui.resolve(e)
    const isTerminal = e.surface === 'terminal'
    const percent = now.percent ?? 0

    return (
      <Box columnGap="lg" rowGap="xs" alignItems="center" flexWrap="wrap">
        <Box gap="sm" alignItems="center">
          <Text color={GRAY}>コンテキスト</Text>
          <Box
            width={12}
            flexShrink={0}
            height={isTerminal ? 1 : 0.3}
            backgroundColor={isTerminal ? 'userMessageBackground' : 'promptBorder'}
          >
            {percent > 0 && (
              <Box
                width={`${Math.min(100, Math.round(percent))}%`}
                height={isTerminal ? 1 : 0.3}
                backgroundColor={colorOf(percent)}
              />
            )}
          </Box>
          <Text tabular color={colorOf(percent)}>
            {now.tokens === null
              ? `— / ${short(now.window)}`
              : `${percent}% (${short(now.tokens)} / ${short(now.window)})`}
          </Text>
        </Box>
        {now.limits.map(one => (
          <Box gap="sm" alignItems="center">
            <Text color={GRAY}>{labelOf(one.kind)}</Text>
            <Text tabular color={colorOf(one.percent)}>
              {`${one.percent}%${resetText(one)}`}
            </Text>
          </Box>
        ))}
      </Box>
    )
  })
}
