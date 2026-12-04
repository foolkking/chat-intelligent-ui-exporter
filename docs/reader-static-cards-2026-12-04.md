# Reader 0.3.12：静态交互内容恢复候选

基线：插件 `8628b0e2634f62e93459f3710f9a76729c0e40f1`（桌面 0.3.11）。
独立工作树/分支：`codex/plugin-static-cards-1204`。不更改 Reader 服务、账号数据或桌面安装。

## 根因与参考依据

Reader 的独立打包白名单没有 `dil-render.js` / sandbox，网页与官方导出包两条保存路径均只调用 `ReaderVisible`。
因此带 `fallbackMarkdown` 的交互卡片只保存备用文字，且误报完整；没有备用文字的卡片不能恢复画面。
旧版真实 Chromium + OPFS + ZIP 回归证实：包里仅有 Markdown、来源索引、manifest，零 PNG，`partial:false`。

通过 Git SSH 读取用户指定的 `letheli710/chat-intelligent-ui-exporter`，固定上游
`0a37146972131288645f2a4638fb0af5c2472bac`。审查 README、LICENSE、`fast-content.js`
的 renderStatic / pictures / captureLearning / learningShot、`sandbox.js`、
`dil-render.js` 的 evaluate / segments / stateVariants / snapshotPng / AppBlock 链路。
MIT，版权 2026 letheli710；保留 LICENSE 和第三方说明。

复用本仓已有 DIL 数据渲染器，而非合并整个新上游；采用其 `9c1a0aa` 的 box/row 方向修复。
上游的原生演示自动滚动、模拟 wheel、分享链接生成和可执行 HTML 导出不移植。

## 实现与边界

| 链路 | 处理 |
|---|---|
| DIL 卡片 | 保存时才按消息串行渲染；PNG + 可检索正文 + 可恢复的其他状态文字。全局导航不调用渲染器。 |
| 网页单聊、批量、选择追加 | 沿用原单次票据/端口/归属校验，离屏页渲染并写 OPFS；双向正文按 65,536 字符分块；只将静态结果写 ZIP。 |
| 官方导出包 | 同一个 static adapter，只有选中的对话执行；缺少画面不能冒充完整。 |
| 原生 learning demo | 只复制当前活动对话中已核实、已挂载且无歧义的 widget，保留现有 canvas 像素。不同项目/对话、隐藏副本、相同类型重复项不猜。 |
| AppBlock | script-free HTML 静态预览 + 文字。脚本/canvas/外部依赖被移除时标记部分保存。**不承诺恢复执行后的应用状态。** |
| 失败/取消 | 源分支变化和取消传播到底；断开端口终止沙箱；栅格化失败保留文字并标记缺失，不误报完整。 |

原生 demo 未挂载、后台批量对话未打开、本地官方包没有真实 DOM、外部图像/库不能安全读取等情况，
仍不能恢复全部画面；明确保留缺失状态，允许原有缺件决策处理。不扫描整段网页、不额外开放权限。
截图只是静态保存，不是把滑块/按钮带到 Reader 继续操作。
旧版已经保存的资料不会自动补图或改写；重新采集后的正文比原 fallback 更完整，
原有前缀/分支保护可能要求确认变化，不绕过数据完整性检查。

## 安全与性能复审

1. DIL 编译代码在 **可终止 Worker** 内执行；不在内容脚本、离屏主线程或 Reader 服务器执行。
   每次编译有独立 2 秒预算；没有网络或扩展 API。iframe 是独立 opaque origin，不是网页可访问资源。
2. 实测原有 AppBlock srcdoc 执行方式会被 `while(true)` 卡死，父页取消也失效。
   本候选不执行 authored AppBlock 脚本：先清理，再用仅授权 capture harness 的 nonce CSP 防御；
   已保留失败记录和修复后取消回归，不通过延长超时掩盖。
3. 外层 15 秒为**无进展等待**，每个完成的静态片段可推进；已完成图片不因下一片段失败而全丢。
   卡片 canvas 有 24M 像素资源保护，不截断正文，不静默裁图；超出能力标记部分保存。
4. 原生 widget 的 DOM/CSS 读取以 8ms 时间预算让出执行；身份核对不逐元素全扫描历史消息。
   不修改原网页、不派发滚轮、不改变阅读位置。外部像素、危险属性不进入截图源。
5. PNG 资源归属具体消息；所选追加只允许所选资源。OPFS 写入失败不当成可忽略的渲染失败。
   渲染协议不新增源码持久副本，上传包无 DIL、AppBlock 脚本或授权信息；
   用户提供的官方导出包仍按原本地来源暂存规则处理。

## 可复现验证

在批准的任务 TEMP/TMP 下，Node 24：

```text
node --test --test-force-exit tests/*.test.cjs
node scripts/reader-static-cards-check.cjs
```

浏览器脚本默认独立 Edge profile；可用 `READER_BROWSER` 指定浏览器。
`READER_APP_LOOP_PROBE=1` 加入 AppBlock 死循环取消回归；
`READER_STATIC_BASELINE` 指向旧工作树复现零 PNG 的失败。
全部数据合成；脚本保存实际输出 PNG、ZIP、结果 JSON。真实账号验收不在这些结果之内。

本轮额外保留：测试 harness 旧 Node/ESM 启动失败、host mock 缺 AbortController、
分发测试遗漏 `dil-render.js` 的来源映射、浏览器测试 inline script 被 CSP 拒绝，
以及全量测试与 CPU 死循环探测同时运行时的原有 `<5ms` 性能门槛失败（6.11ms）。
没有降低阈值、修改原测试含义或新增 skip。
[当前精确结果、截图及分发摘要](evidence/static-capture-2026-12-04/README.md)。

## 用户真实账号验收

CI/安装资格通过后才替换桌面，再在 Chrome 重新加载插件：

- 普通 DIL 卡片：单条保存后在 Reader 正文同时看到 PNG、中文正文，搜索能命中文字。
- 同一对话的选择追加、批量导入各验一次；只保存被选内容，进度/最终回执沿用现有流程。
- 打开含原生演示的回答并等正文完成，再保存；比较图中最后一行、canvas 内容和来源画面。
- 有动态 AppBlock/远端未挂载演示时，核对仍然报告部分内容，而不是错误显示完整。
- 开始保存后取消、切换对话；不再继续采集旧来源、不残留沙箱，不影响下一次保存。

**本候选不是个人账号截图/导入验收通过，也不是 Reader 新部署。**
