# 部署

当前有一个临时公网地址（localhost.run 隧道）：

**https://c87e3620934e1a.app.lhr.life**

它依赖这台电脑、本地 `node server.mjs` 和 SSH 隧道一直运行；隧道重启后域名会变。  
要一个长期地址，用 Render / Railway 部署。

---

## 方案 A：Render Blueprint（推荐长期）

仓库里已有 `render.yaml`，包含：

- Node Web Service
- 1GB 持久磁盘，挂到 `/var/data`
- `ACCOUNTS_FILE=/var/data/accounts.json`，账号和生词本不会随重启丢失
- 生成额度：每 IP 6 次/小时，全局 120 次/天
- `COOKIE_SECURE=1`

一键部署：

**https://render.com/deploy?repo=https://github.com/yinwuliangzi/word-atlas**

部署时只需要：

1. 连接 GitHub，选择 `yinwuliangzi/word-atlas`
2. 在 `LLM_API_KEY` 填你的模型 key
3. 确认 `LLM_BASE_URL` / `LLM_MODEL`（默认是当前的 `yenlook` 通道）
4. Apply

> `render.yaml` 用的是 `plan: starter`（持久磁盘需要付费计划）。  
> 如果改成 free plan，账号文件会随实例重启丢失。

---

## 方案 B：Railway

1. 新建 Project → Deploy from GitHub repo
2. 选择 `yinwuliangzi/word-atlas`
3. 添加 Volume，挂载到 `/var/data`
4. 环境变量：

```env
LLM_API_KEY=你的 key
LLM_BASE_URL=https://yenlook.cn/v1
LLM_MODEL=gpt-5.6-sol
HOST=0.0.0.0
COOKIE_SECURE=1
ACCOUNTS_FILE=/var/data/accounts.json
GENERATION_PER_IP_HOUR=6
GENERATION_DAILY_CAP=120
```

---

## 方案 C：Docker

```powershell
docker build -t word-atlas .
docker run -p 8080:8080 `
  -e LLM_API_KEY=你的key `
  -e LLM_BASE_URL=https://yenlook.cn/v1 `
  -e LLM_MODEL=gpt-5.6-sol `
  -e HOST=0.0.0.0 `
  -e COOKIE_SECURE=1 `
  -e ACCOUNTS_FILE=/var/data/accounts.json `
  -v word-atlas-data:/var/data `
  word-atlas
```

---

## 临时隧道（现在这个）

```powershell
ssh -o StrictHostKeyChecking=no -T -R 80:127.0.0.1:8787 nokey@localhost.run
```

适合演示，不适合正式服务：

- 电脑关机 / 断网 / 关闭终端 → 网站下线
- 隧道重启 → 域名变化
- 免费线路会限速

---

## 部署后检查

1. `GET /api/health` 返回 `ok: true`、`demoMode: false`
2. 打开首页，注册一个账号
3. 收藏一个词 → 退出 → 重新登录，生词本应恢复
4. 打开「测验」→ 选择题 / 拼写各做一题
5. 连续生成超过限额时，应返回 429，而不是无限消耗模型额度

---

## 安全边界

- `.env` 不进仓库，API key 只放平台环境变量。
- 账号密码用 PBKDF2-SHA256 加盐存储。
- 登录 Cookie 是 HttpOnly + SameSite=Lax；HTTPS 公网会加 Secure。
- 当前账号系统没有邮箱验证、找回密码、第三方登录。
- 公开站点会消耗你的模型额度；保留生成额度限制。
