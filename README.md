# my-claude-code-token-usage

Claude Codeの入力欄の上に、トークン使用量を1行で表示するmodです。

```
コンテキスト ████░░░░░░░░ 33% (130k / 400k)   5時間枠 3%   7日間枠 0%
```

## 表示内容

- **コンテキスト**: 今の会話が使っている、自動コンパクトのウィンドウに対する割合（モデルの上限より小さいことがあります）
- **5時間枠・7日間枠**: プランの利用枠の使用率（サブスクリプションの場合のみ）

表示は使用率に応じて変わります。

- **60%未満**: グレー
- **60%以上**: 黄。利用枠にはリセット時刻も表示（例: `72% (〜14:30)`）
- **80%以上**: 赤。リセット時刻の表示は60%以上と同じ

会話の開始直後や圧縮の直後は、次の応答までコンテキストが「—」になります。

## インストール

- **ターミナル**: Claude Codeの入力欄に、次のコマンドを入力します。

  ```
  /plugin install my-claude-code-token-usage --marketplace akthrms/my-claude-code-token-usage
  ```

- **デスクトップアプリ**: 入力欄の横の「+」→ Plugins → Add marketplace で `akthrms/my-claude-code-token-usage` を追加し、Add plugin を選びます。

## 開発

- **設定の検証**: `claude plugin validate .`
- **テストの実行**: `claude plugin test .`

## ライセンス

[MIT](LICENSE)
