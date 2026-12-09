# WORD ATLAS / 词源解剖室

输入一个**词表范围内**的英文单词或词组，自动生成“认知语义 × 词源考古”的 12 层解剖。

这是一个独立网站，不再依赖 Notion。

![首页](docs/home.png)

## 现在能做什么

- 选一个范围：四级核心词 / 六级核心词 / 四级真题核心词组 / 四级真题拓展词组
- 输入范围内的单词或词组，自动补全
- 四级真题工作台：2024.06 第一套，写作 / 听力 / 长篇阅读 / 选词填空 / 翻译 / 仔细阅读（六题型），带答案、诊断和训练
- 自动生成完整词条：定义、图式、邻近词、范畴、词性变迁、形态家族、易混词、搭配矩阵、记忆钩子、词源时间轴
- 右侧 12 区块折叠索引，可逐块阅读
- 42 项人工检查表 + AI 自检
- 背单词：顺序背诵（按词表原始顺序从头到尾，自动保存进度）、随机复习、只背错词
- 测验：选择题 + 拼写测试，答错的词自动进生词本
- 生词本：不认识的词自动收藏，支持复习和跳回完整解剖
- 账号与云同步：用户名/密码登录，生词本跨设备同步
- 导出 Markdown / 复制 JSON
- 没有 API key 时进入演示模式，直接看 2 条高质量示例

四级真题工作台：

<http://127.0.0.1:8787/exam>

![四级真题工作台](docs/exam-home.png)

![长篇阅读匹配](docs/exam-matching.png)

![仔细阅读](docs/exam-careful.png)

## 预置词库（不调用模型）

四级范围共 **5,829 条**：

- 四级核心词 4,293
- 四级真题·核心词组 768
- 四级真题·拓展词组 768

每一条都有预置释义；有音标、例句、词根、同义、主题的也一并写入。  
搜索默认走「基础卡片」，直接读取本地词表，**不调用模型**；背单词、测验、生词本也都不调用模型。

只有点「完整解剖」时才会调用 AI 生成 12 层长文。全量 5,829 条的 12 层长文没有预生成（单条约 2–3 分钟，全量需要数十小时和大量 token）；目前只对已生成/缓存的词提供完整长文。

### 顺序背诵

点顶部「背单词」默认进入 **顺序背诵**：

- 按词表原始顺序走，从第 1 个到最后一个
- 顶部显示「顺序 12 / 4293」
- 每翻一张、每点一次「认识 / 不认识」都会保存进度
- 关闭页面、换天再打开，会从上次的位置继续
- 「倒序开始」从最后一个词倒着背
- 「标记进度」给当前位置打星，下次一键回到这里

其他两种模式：

- **随机复习**：随机抽 40 个，适合抽查
- **只背错词**：只练测验答错 / 背词时不认识的词

![词条页](docs/entry.png)

## 启动

```powershell
cd D:\deepseek_work\word-atlas
node server.mjs
```

打开 <http://127.0.0.1:8787>。

没有 `.env` 也能启动，但只能生成演示词：

- thrive
- flourish

## 接入真实模型

复制 `.env.example` 为 `.env`：

```powershell
Copy-Item .env.example .env
```

填入任意 OpenAI-compatible API：

```env
LLM_API_KEY=你的 key
LLM_BASE_URL=https://api.deepseek.com
LLM_MODEL=deepseek-chat
PORT=8787
```

然后重启：

```powershell
node server.mjs
```

支持 DeepSeek、OpenAI、以及兼容 `/chat/completions` 的其他服务。  
如果服务不支持 `response_format: json_object`，代码会自动去掉该参数重试一次。

生成接口有额度保护：

```env
GENERATION_PER_IP_HOUR=6
GENERATION_DAILY_CAP=120
```

缓存词条不受额度限制。

## 账号与生词本云同步

- 顶部「登录」可以注册 / 登录。
- 密码用 PBKDF2-SHA256 加盐存储，不保存明文。
- 登录态使用 HttpOnly Cookie（`wa_session`）。
- 生词本保存在 `data/accounts.json`，登录后自动同步。
- 游客仍可使用本地生词本（`localStorage`）。
- 退出登录会清空本机生词本，重新登录会从服务器恢复。

当前是轻量账号系统：没有邮箱验证、找回密码、第三方登录。  
部署到 Render/Railway 时，如果要长期保存账号，需要挂持久磁盘；否则容器重启后 `data/accounts.json` 会丢。

## 当前词表与重生成

词表有两部分：

1. `四六级离线学习.html` 的 `VOCAB.c4` / `VOCAB.c6`（筛出名词、动词、形容词、副词）
2. `D:\BaiduNetdiskDownload\四级真题词组` 里的两本词组 PDF（核心 768 + 拓展 768）

| 范围 | 条目数 |
|---|---:|
| 四级核心词 c4 | 4,293 |
| 六级核心词 c6 | 5,389 |
| 四级真题核心词组 | 768 |
| 四级真题拓展词组 | 768 |
| 合计 | 11,218 |

重新生成：

```powershell
$env:CET_SOURCE = "C:\Users\xuxiaoyang\Desktop\四六级离线学习.html"
& "C:\Users\xuxiaoyang\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\python\python.exe" scripts\build-phrases.py
npm run build:data
```

如果要换成自己的词表，编辑 `data/words.json`：

```json
{
  "scopes": [
    { "id": "my-scope", "name": "我的词表", "description": "..." }
  ],
  "words": [
    { "word": "thrive", "scope": "my-scope", "pos": ["动词"], "brief": "茁壮成长；兴旺" }
  ]
}
```

生成器会做三件事：

1. 单词是否在列表里；不在就不调用模型。
2. 是否和所选范围匹配。
3. 生成完成后校验 JSON 结构、邻近词来源、词源来源。

## 目录

```
word-atlas/
├─ server.mjs               # 静态站点 + 生成 API + 范围守卫 + 缓存
├─ lib/schema.mjs           # JSON 结构、提示词、校验器
├─ data/
│  ├─ words.json            # 四级 / 六级词表（从 VOCAB 抽取）
│  ├─ demo-entries.json     # 无 key 演示数据
│  └─ cache/                # 生成结果缓存
├─ scripts/
│  └─ build-cet-data.mjs    # 从 HTML 的 VOCAB 重新抽取词表
├─ public/
│  ├─ index.html
│  ├─ styles.css
│  └─ app.js
├─ .env.example
└─ package.json
```

## 生成流程

```
输入词 → 范围校验 → 模型生成 JSON → 结构校验
      → 失败重试 1 次 → 通过则缓存并返回
      → 前端渲染 12 区块
```

- 提示词要求所有字段必填，空值只用 `无 / 存疑 / 不适用`
- 邻近词必须来自同一范围
- 词源至少 1 个可复查来源
- 42 项检查表不由模型勾选；模型只输出 `review.unverified` 和 `review.warnings`
- 生成结果缓存在 `data/cache/`，同一个词不会重复扣 token

## 部署

完整部署步骤见 [DEPLOY.md](DEPLOY.md)。

- `render.yaml`：Render Blueprint，含持久磁盘、账号文件路径、额度限制
- `Dockerfile`：任意 Docker 平台
- 临时公网：`ssh -R 80:127.0.0.1:8787 nokey@localhost.run`

> 公开站点会消耗模型额度，已内置每 IP 6 次/小时、全局 120 次/天的默认限制。可通过环境变量调整。

## 发布到 GitHub

公开仓库：

**https://github.com/yinwuliangzi/word-atlas**

本地修改后：

```powershell
cd D:\deepseek_work\word-atlas
git add .
git commit -m "update"
git push origin main
```

`.env` 已被 `.gitignore` 排除，API key 不会进仓库。

## 重要边界

这是 **AI 草稿生成器**，不是自动定稿器。

词源、首见世纪、搭配频率、例句都可能出错。页面的「AI 自检」会列出模型自己没把握的地方；引用前请回查 Wiktionary、Etymonline、OED 或论文。

如果要用于出版或教学，建议保留人工复核流程：先看 AI 自检，再逐项过 42 项检查表。

## 已知限制

- 当前词表从 `四六级离线学习.html` 的 VOCAB 数据抽取：四级 4293、六级 5389，加上四级真题核心词组 768、拓展词组 768，共 11218 条。
- 没有用户系统，生成缓存保存在本机。
- 没有数据库；刷新页面不会丢，但换电脑不会同步。
- 词源时间轴依赖模型输出，必须人工抽查。
- 42 项勾选只保存在浏览器 localStorage。

