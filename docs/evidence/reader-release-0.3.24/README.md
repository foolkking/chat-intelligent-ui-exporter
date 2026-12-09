# 0.3.24 分发候选：本机验收

**2026-12-09 16:47（Asia/Shanghai，UTC+08:00）**。基准
`333db0e7a7d20765b1001eb4bea98e8f93f7de90` / `codex/plugin-distribution-1209`，
生成的 Reader manifest 从 0.3.23 升为 **0.3.24**；上游导出器 1.0.6 不变。
这是未提交工作树，**未提交、未发布、未改 Reader 服务、未操作个人浏览器配置**。

## 实际变更

- 原 contract 完整门禁之后生成公共摘要步骤；仅标签 `reader-v<version>` 可以进入发布。
  发布 job 只读本 run/attempt 的中性工件，不检出或重建；核对 tag、摘要及草稿资产后公开。
  保留错误旧发布和冲突草稿，详情见[发布合同](../../reader-release.md)。
- 同扩展 ID 的实例绑定增加本机标记；初次迁移只保留可归属本实例的访问令牌和配对，
  原同站账本保留。跨站清理旧业务状态、短码、授权和会话票据，拒绝旧上下文请求。
  项目确认在打开授权窗口前后都核对所有者；host RPC、任务票据及重试调用显式带 origin。
  本地来源别名按实例分开，旧无归属别名不猜测迁移；普通布局偏好不清空。
- 设置只在已配对且打开时查询本实例的 `GET distribution`，数字分段比较。
  只有新版显示一个附版本的本实例安装链接；404、离线、同版或非法版本不增加提示。
  普通未连接区的 `#instance` 元素、赋值与样式已删除，不是隐藏处理；设置里的实例核对信息保留。
- ID `gihbiofiiflkckcmomddkkjkoifkddfi`、原五项权限、固定来源注入范围不变。
  中性包不含部署地址、不设置 `update_url`；不能宣称浏览器静默升级。

## 最终包与结果

任务临时根目录记作 `$T`（本轮用户指定的 `plugin-tests`）。交付文件：
`$T/final-neutral-0.3.24/chat-reader-0.3.24.zip`，393,510 字节，70 个成员；
旁边是原单行 `.sha256` 和本机 `local-verification.json`。

```text
991f953092794ea119973a59754853917a3f8ed5408e8d99ed88f87bd6367b4f  chat-reader-0.3.24.zip
```

最终批次 `$T/acceptance-0.3.24-20261209-164614/` 的输入文件摘要在测试后逐一读回，全部未变。
两个中性构建逐字节相同；交付仅复制该批次资产，并逐字节核对 ZIP 内全部成员与生成目录。
命令、退出码、时间及选定源码摘要见[结构化回执](verification.json)。

| 检查 | 实测结果 |
|---|---|
| Node 24.22.3，原 `npm test` | 716 项：653 通过、63 个既有私有夹具跳过、0 失败/取消；原性能阈值未变 |
| 独立导航 TAP + 原完整性核验器 | 46/46，退出 0 |
| Python 3.11.7，直接执行实际工作流发布代码 | 6 组通过：草稿/分页/重试、错误旧发布、移动标签、错误摘要/资产、工件范围；无真实网络或发布 |
| 原正常隔离离屏及上传 ZIP | 13 检查，Chrome 158.0.8127.37，退出 0 |
| 原双标签普通及原生画面门禁 | 每组 4 检查，Edge 158.0.4370.61，均退出 0 |
| 两实例全量包 + 真浏览器显式重载 | Chrome、Edge 各 11 检查，均退出 0；本地模拟 API，刻意复用相同设备/账号 ID，旧授权/任务不串站 |
| 工作流原中性构建与标签 shell | 均退出 0；错误版本标签负对照退出 1（预期拒绝） |
| 公开校验 PowerShell 示例 | 模拟固定 REST 元数据及真实中性 ZIP，成功步骤通过、跳过/失败步骤拒绝；不是在线 Actions 查询 |

## 失败记录与边界

- `$T/qualification-20261209-163534/node.log` 保留一次原卡片性能门槛失败：最快批次
  **6.17 ms/card**，要求 `<5 ms`。未改实现、阈值或并发语义；后续完整重跑及最终批次通过。
  本机负载敏感性仍是风险，不能用本机重跑代替标签 CI。
- 同批次 `neutral.log` 保留 Windows `sha256sum` 的二进制 `*` 标记与规范双空格行不一致。
  改为实测 digest 后 `printf` 规范行逐字节比较；不是放松摘要校验。最终工作流原 shell 通过。
- 同批次 `two-instances-chrome.log` 及 `$T/instance-chrome-{diagnostic,disable-reason}.log`
  保留显式重载超时。诊断为全新测试配置没有开发者模式，Chrome 报
  `unsupportedDeveloperExtension: true` 并禁用扩展。测试工具现在先在**自己新建的配置**
  启用文档要求的 Developer mode；不绕过沙箱、不更改用户浏览器。最终 Chrome/Edge 均验证换绑后必须重新配对。
- `$T/qualification-final-20261209-164351/` 是普通网址删除之前启动的中间批次，
  不冒充最终源码全量资格。最终包只对应上表的 acceptance 批次。
- 依赖从本机缓存按 lockfile 安装（Node 24 的 npm CLI，`npm ci --ignore-scripts --no-audit --no-fund --offline`，退出 0）。
  初次系统 npm 由 Node 20 启动的 engine 警告日志仍保留，后续已使用 Node 24 重装并测试。
- 无真实 GitHub run/attempt、正式标签或 Release 资产发布；GitHub Linux CI 的首次真实执行仍待授权。
  浏览器检查是合成来源、临时配置与 loopback 服务，不认证个人账号、生产导入或静默升级。
  中性 ZIP 只绑定 `https://reader.example.test`；实际连接须由可信 Reader 实例绑定后交付。
