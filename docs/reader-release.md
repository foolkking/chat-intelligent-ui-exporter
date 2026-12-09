# Reader 插件：正式 Release 与公开证明

正式标签是 **`reader-v<打包 manifest.version>`**（本候选 `reader-v0.3.24`），与上游导出器版本无关。公开仓库的标签推送在精确提交执行原 `reader-contract.yml` 的完整 `test` job；分支推送和 PR 不发布。不要把独立本机测试、普通分支的参考制品、草稿或预发布当作正式资格。

| 边界 | 合同 |
|---|---|
| 公共资产 | 仅 `chat-reader-<version>.zip` 与原 `.zip.sha256`（小写 SHA-256、两个空格、ZIP 文件名、LF）。ZIP 只绑定 `https://reader.example.test`，不含部署配置。GitHub 的自动源码归档不是扩展包。 |
| 公开证明 | Release body 有唯一一行 `Reader-CI: <run_id>/<run_attempt> <40hex github.sha>`。`test` 的末步名称为 `Verified neutral SHA-256 <64 lowercase hex>`；摘要来自实测 ZIP 的 step output。必须同时核对标签提交、工作流、精确尝试、作业和该步骤的成功状态，不能只信名称或资产自报摘要。 |
| 实例分发 | 由具体 Reader 的可信部署配置绑定 origin；实例 ZIP 有自己的摘要。公开 Release 本身不承载实例包，扩展不向 GitHub 发送设备请求。 |
| 浏览器 | 同 ID、原权限，无 ZIP `update_url`。发布成功、Reader 提供下载、用户替换程序、扩展管理页重新加载、刷新 ChatGPT 是不同事件；解压加载不支持据此宣称静默升级。 |

## 不用 GitHub token 核验

在 PowerShell 中将 `$v` 设为要检查的版本，当前目录放从该标签 Release 下载的两个原始资产。下例只访问固定公开仓库的 REST 元数据，不需 Actions 工件下载权限。尚未发布、限流、运行未结束、证据缺失或不一致时停止，不回退到“最新绿色运行”。不要把个人凭据或部署地址填入命令。

```powershell
$ErrorActionPreference = 'Stop'
$v = '0.3.24'; $tag = "reader-v$v"; $leaf = "chat-reader-$v.zip"
$repo = 'foolkking/chat-intelligent-ui-exporter'
$api = "https://api.github.com/repos/$repo"
$r = Invoke-RestMethod "$api/releases/tags/$tag"
if ($r.draft -or $r.prerelease -or $r.tag_name -cne $tag -or
    $r.assets.Count -ne 2 -or $r.assets.name -cnotcontains $leaf -or
    $r.assets.name -cnotcontains "$leaf.sha256") { throw 'Not the stable release pair' }
$proof = @($r.body -split '\r?\n' | Where-Object { $_ -cmatch '^Reader-CI:' })
if ($proof.Count -ne 1 -or $proof[0] -cnotmatch '^Reader-CI: ([1-9][0-9]*)/([1-9][0-9]*) ([a-f0-9]{40})$') { throw 'Invalid Reader-CI proof' }
$rid, $attempt, $sha = $Matches[1], $Matches[2], $Matches[3]
$ref = Invoke-RestMethod "$api/git/ref/tags/$tag"
if ($ref.ref -cne "refs/tags/$tag") { throw 'Wrong ref' }
$obj = $ref.object
for ($i=0; $i -lt 8 -and $obj.type -ceq 'tag'; $i++) {
  if ($obj.sha -cnotmatch '^[a-f0-9]{40}$') { throw 'Invalid tag object' }
  $obj = (Invoke-RestMethod "$api/git/tags/$($obj.sha)").object
}
if ($obj.type -cne 'commit' -or $obj.sha -cne $sha -or $r.target_commitish -cne $sha) { throw 'Tag moved or wrong release commit' }
$workflow = Invoke-RestMethod "$api/actions/workflows/reader-contract.yml"
$runApi = "$api/actions/runs/$rid/attempts/$attempt"
$run = Invoke-RestMethod $runApi
if ($run.workflow_id -ne $workflow.id -or $run.repository.full_name -ine $repo -or
    $run.head_sha -cne $sha -or [string]$run.id -ne $rid -or [string]$run.run_attempt -ne $attempt -or
    $run.event -cne 'push' -or $run.status -cne 'completed' -or $run.conclusion -cne 'success') { throw 'Unqualified attempt' }
$page = Invoke-RestMethod "$runApi/jobs?per_page=100"
if ($page.total_count -ne $page.jobs.Count) { throw 'Incomplete jobs listing' }
$job = @($page.jobs | Where-Object name -CEQ 'test')
if ($job.Count -ne 1 -or $job[0].conclusion -cne 'success' -or $job[0].head_sha -cne $sha) { throw 'Missing qualified test job' }
$pin = (Get-FileHash -LiteralPath $leaf -Algorithm SHA256).Hash.ToLowerInvariant()
$sum = [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes((Resolve-Path -LiteralPath "$leaf.sha256").Path))
if ($sum -cne "$pin  $leaf`n") { throw 'Bad checksum line' }
$step = @($job[0].steps | Where-Object { $_.name.StartsWith('Verified neutral SHA-256 ') })
if ($step.Count -ne 1 -or $step[0].conclusion -cne 'success' -or
    $step[0].name -cne "Verified neutral SHA-256 $pin") { throw 'No matching public CI digest' }
"Verified $tag / $rid attempt $attempt / $sha / $pin"
```

## 维护者：草稿、重试和权限

- 只有依赖 `test` 成功的标签发布 job 有 `contents: write`。它不检出代码、不重打包；只下载本 run、SHA、attempt 命名的单一不可变工件，读回 ZIP 内的版本和绑定，复算摘要并逐字节核对原校验行。
- 写入前核对标签仍指向该测试提交，枚举包括草稿的 Release。先在草稿上传，按资产名、状态、长度和 GitHub 记录的 SHA-256 复核**两个**资产，最后再次核对标签，才将草稿转为稳定公开版。应保护正式标签不允许移动，并限制仓库发布写权限。
- 失败后使用 **Re-run all jobs**，不要仅重跑发布 job 来借用上一尝试的资格。仅可续传本 run、同一提交、相同版本、证明可识别且已有资产完全匹配的草稿；只补缺失资产。多余、损坏、上传未完成、来源不明或相互冲突时保留现场，人工审查。不覆盖、删除或改写已公开的旧发布；错误公开版应以新 manifest 版本和新标签纠正。
