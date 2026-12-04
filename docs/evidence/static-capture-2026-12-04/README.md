# 静态交互截图恢复：本机证据

日期：2026-12-04，Asia/Shanghai。产品提交：
`782cdfa214248e8c4a0184f83880f19d44eeaff8`（候选 0.3.12）。

- [验证回执](validation.json)：607 项测试，544 通过，63 个既有私有夹具跳过，0 失败。
- [真实浏览器合成回归](browser.json)：17 项通过；Edge 158 独立 profile，真实扩展/离屏页/OPFS/ZIP；
  网络探针 0 次访问，取消 AppBlock 约 262ms。
- [旧版失败](before.json)：0.3.11 在同一合成对话输出零图片，仍报告 `partial:false`。
- [旧正文](before.md) / [新正文](after.md)，均为合成数据；文档副本仅去掉末尾多余空行，原始 ZIP/正文仍在任务证据目录。

![真实生成的卡片 PNG](card.png)
![已核实原生 widget 的 canvas 截图](native-widget.png)

本机两次中性安装包逐字节一致；实例包 67 个文件、扩展 ID 与权限保持不变：

```text
version: 0.3.12
instance ZIP SHA-256:
5fed5d5c966cd212c7cace7f5ce8356902c12575d4155e0afba5e5efe99e6305
local neutral ZIP SHA-256:
9b2479cf048bdcd37a7c714efc275bad9382013ef4b154a16c36c208a4ca6f9c
```

**该中性摘要是本机证据，不是 GitHub CI 工件。**
未核验本次 GitHub CI；未替换桌面（仍为 0.3.11）；未改变 Reader 服务。
没有真实账号最终 committed 回执，不宣称真实 ChatGPT 截图或全量功能验收通过。

## 复审后仍保留的限制

- 远端/后台未挂载的 ChatGPT 原生演示无法凭 API 名称生成原画；局部 DOM 截图不冒充历史全覆盖。
- AppBlock 来源脚本不能执行：实测原 srcdoc 路径的死循环会卡住父页，故仅做 script-free 静态预览，
  并对依赖脚本/外部资源的内容标记部分保存。
- 外部图像、不可读 canvas、超过栅格资源预算的画面仍有缺失；正文保留，错误不伪装成完整。
- 默认态 DIL 截图不是用户最后一次点击状态；其他可恢复状态仅保留文字。

原始失败、重试及精确最终日志存于批准的任务临时目录
`E:\chat-reader-temp\plugin-visual-capture-1204`，文件摘要列于验证回执。
保留了 AppBlock 死循环失败及 `<5ms` 原性能门槛的一次 6.11ms 失败；最终串行运行浏览器与完整
Node 测试后通过，原断言/门槛/skip 未放宽。
