# 0.3.13：按原导出器恢复原生交互截图

日期：2026-12-04，Asia/Shanghai。基线 `18f66f35593fc499963fd51096a6932dcb97e1e6`。
范围仅为插件；没有修改或部署 Reader 服务器，没有覆盖桌面 0.3.12，没有操作真实账号。
CI 和正式分发仍待本候选的精确回执，不能沿用 0.3.12 的资格。

## 原因与原项目依据

用户指定 `letheli710/chat-intelligent-ui-exporter`，Git SSH 核实固定上游
`0a37146972131288645f2a4638fb0af5c2472bac`，MIT（仓库保留原版权和许可证）。
直接阅读 `extension/fast-content.js` 的 `shootLearning`、`learningBlocks`、
`learningShot`、`chatPlace`、`restorePlace`、`captureLearning` 以及
`extension/dil-render.js` 的 `isLearningViz`、`learningVizNode` 和静态绘图路径。
没有使用 Web Search，没有将第三方代码的兼容说明当作本账号实测。

0.3.12 只复制当时已经挂载且匹配的图块：历史消息未挂载时返回缺图，没有推动原生渲染。
另外，真实归属可能在 `data-response-body` 等外层容器；只含引用的消息可能在进入截图前
已被过滤。图像原本附在回答末尾，而非原交互位置。新回归还发现动画文字变化被
`ReaderPageIndex.sample()` 误判为正文编辑，截图会被取消。

原项目采用逐屏接近、等待占位结束再复制真实画面，最后恢复原阅读位置。已适配相同机制，
不是用整页截图、固定延长超时、强制展开全部 DOM 或增加浏览器调试权限来代替。

## 实际修改

| 模块 | 行为 |
|---|---|
| `reader/static-dom.js` | 保存专用会话；0.8 视口步进；接近目标 450ms、普通步进 250ms；到顶等待真实分页进展；每引用总计 3 秒占位预算，不随 DOM 替换续命；单目标与返回搜索有界。按稳定消息/轮次及偏移返回，不用旧 scrollTop 猜位置。 |
| 同模块 | 借鉴 `learningShot`，复制计算样式、伪元素及 canvas 像素，隐藏控制按钮，保留外部资源/脚本限制。相同类型重复交互仅在整组数量和类型顺序一致时按消息内顺序匹配；缺项或额外项不猜。 |
| `extension/source-dom.js` | 复用活动时间线查询，按外层回答的真实身份核对图块；拒绝外会话、重复所有者和角色冲突。 |
| `reader/page-index.js` | 只在语义指纹里排除原生动画内部变化；全文搜索与定位文字仍保留。正文、来源、角色、分支和真实消息 ID 的校验继续有效。 |
| `extension/fast-text.js`、`extension/dil-render.js` | 原位置放置每引用独立图片槽；仅引用回答仍进入保存；保留公式和说明；兼容旧式只有公式的 learning block。普通旧导出器不会泄漏未解析的 `learning:` 图片链接。 |
| `reader/source-file.js` | 从已校验分支元数据提供轻量消息/别名顺序，不额外转换历史正文。 |
| `reader/capture.js` | 当前对话整条保存、选择追加、当前页批量共用截图路径；返回阅读位置后才完成包。批量采集当前对话时也执行实时来源/分支核对。 |
| `reader/archive-source.js` | 本地包无法提供原生画面时原位说明，真实缺失保持 partial；选择仅正文不伪报缺少有意省略的图片。 |
| `reader/static-sandbox.js` | DIL.render 后异常不丢已完成树；静态绘图最多重试三次；缺外层程序仍保留可安全读取的 AppBlock 静态内容，不能恢复的部分继续标记缺失。 |

用户真实操作、取消、页面/分支变更优先，不在用户操作后继续自动恢复滚动。
程序化 WheelEvent 始终为 untrusted；不伪造用户输入，不创建公开分享链接。
AppBlock 来源脚本仍不执行，DIL 保持无网络 opaque sandbox/可终止 Worker 边界。

## 测试与效果复查

证据见 [目录](evidence/native-capture-2026-12-04/)。样本全部为合成内容。

- 全量 Node：613 项，550 通过、0 失败、63 个原有私有夹具缺失跳过；没有新增 skip，
  没有修改原断言或 5ms 性能门槛。
- 真实 Edge 解压扩展：原生采集 **12/12**；静态 DIL/本地包 **27/27**。
  包括滚动才能挂载、延迟替换、伪元素与 canvas、两次重复类型、动态数值、正文与分支修改、
  主动滚动/取消、回读偏移、占位反复替换、local DIL/plain × 仅正文/带附件。
- 未挂载样本：旧版 PNG=0、scroll=0，新版 PNG=11,830 bytes，底部恢复到实际新底部；
  内容上方插入 120px 后，稳定锚点偏移仍为 -170px，而不是恢复错误的旧 scrollTop。
- 同一合成 DOM 在上游 `learningShot` 与本候选绘图：800×320，改变像素 **0**。
  已实际查看 PNG；它只证明这一画布/伪元素样本等价，不证明所有真实交互等价。
- 静态安全探测：网络请求 **0**；含死循环脚本的 AppBlock 不执行，取消 **257ms**。
- 本候选实例包的实际 capture→host→archive 管线接入真实浏览器生成的 PNG；Reader
  `fb79903997151512e026b0eb14f63b63ef378e46` 的隔离 TestClient/SQLite + 分析/提交服务
  验证 **1 passed**：两次 `committed`，分别 created/unchanged，正文 canonical 图片引用存在，
  图片 HTTP 200、11,830 bytes、SHA-256 完全一致。不是生产 PostgreSQL 或真实账号最终验收。
- 两次本机中性打包一致，67 文件。实例域名、扩展 ID、权限与桌面旧版相同。
  本地摘要不是独立 CI 证明，不能据此跳过正式分发门槛。

### 失败保留

保留旧版未挂载失败、修改前动画状态误判失败及全量尝试。
首轮/次轮分别出现旧公式输出不兼容、旧式 matched_type 记录被过窄识别；已按原项目的
公式/动画区分并保留 Reader 旧字段兼容修复，原断言保持。
本机并行全量曾出现 HTML 卡验证耗时 5.49/5.98/约 5.00ms 超过原 5ms 门槛；
该验证函数及测试未改。把新增用例归入既有静态测试文件，避免额外测试进程重复加载 jsdom；
之后全量通过，但耗时仍有负载敏感性，失败不会删除，CI 仍须独立核验。
另一个初版测试错误比较了 hydration 前后 scrollTop 数字，而非变化后的真实底部；
已改为实际底部 ≤1px，稳定锚点偏移断言仍 ≤1px。

## 未覆盖和用户验收

1. 当前页保存能寻找原生画面；其他未打开对话的 API 数据、本地官方导出包不含该画面，
   仍只能保留说明并标记缺失。DIL 静态卡片可由源码在各入口生成，二者不能混为一谈。
2. 后台标签只能复制已经渲染的内容，不强行滚动；本机未完成真实后台节流验收。
3. 被污染 canvas、外部图片、仅 JS 可运行的 AppBlock、无法证明归属或排序的重复交互，
   不承诺完整，不能通过降低安全边界把缺失变成假成功。
4. 正式安装后，请保持 ChatGPT 标签在前台，在原来失败的对话末尾点击保存；期间先不要
   主动滚动。核对远端图块 PNG 出现在原正文位置、保存后返回阅读位置，以及 Reader 中
   图片可直接查看。再测试选择追加、当前页批量、主动取消和同一回答多个交互。
5. 正式 CI 通过、ZIP 独立摘要核验后才替换桌面。浏览器重新加载和真实账号验收由用户完成。

### 可复现命令（PowerShell）

```powershell
$env:TEMP='E:\chat-reader-temp\card-save-followup-1204'
$env:TMP=$env:TEMP
# 使用 Node 24；干净检出先 npm ci --ignore-scripts --no-audit --no-fund
node --test --test-force-exit tests/*.test.cjs
$env:READER_STATIC_UPSTREAM='E:\chat-reader-temp\plugin-visual-capture-1204\upstream'
node scripts/reader-native-capture-check.cjs
$env:READER_APP_LOOP_PROBE='1'
node scripts/reader-static-cards-check.cjs
# 原生改前回归：将 READER_STATIC_BASELINE 指向 18f66f3 的干净检出再运行上面的 native 脚本。
```

上游完整 `extension/fast-content.js` SHA-256：
`3ac2fc5cbc3147309f179dd900da23006905421219107dafbc184d6a8a9f05ff`。
