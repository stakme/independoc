---
title: 静的ホスティングへのデプロイ
sidebar_position: 2
description: GitHub Pages や社内 Web サーバーへの公開手順
---

# 静的ホスティングへのデプロイ

`nulldepdoc build` の出力は純粋な静的ファイル（HTML / CSS / JS / JSON）のみです。サーバーサイドの Node.js 実行環境は不要です。

## サブパス配下での公開（GitHub Pages 等）

リポジトリ配下（例：`https://example.github.io/nulldepdoc/`）で公開する場合は、`--base` オプションまたは設定ファイルの `basePath` を指定してビルドします。

```bash
node ./bin/nulldepdoc.js build --base /nulldepdoc/
```

## CI でのビルド例（GitHub Actions）

`npm install` ステップ自体が不要なため、CI の実行時間も非常に短く、レジストリ障害やサプライチェーン攻撃の影響を受けません。

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: 22
- run: node ./bin/nulldepdoc.js check
- run: node ./bin/nulldepdoc.js build --base /nulldepdoc/
```
