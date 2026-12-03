# 未来启用 Django 账户

获准部署后，将账户片段合并到腾讯云轻量实例现有的 HTTPS 站点。Nginx 终止 TLS，账户路由经回环地址 `127.0.0.1:8000` 到 Waitress，其余公开资源沿用现有站点配置。浏览器表单、会话探测和静态资源都使用当前域名。

## 应用和数据

```text
/opt/ouronex-official-website/
  current -> releases/<release-id>
  releases/<release-id>/
    app/
      package-manifest.json
      backend/                 # manage.py、源码、模板、staticfiles/
    public/                    # 仅包含公开 manifest 列出的文件
  shared/
    config/ouronex.env
    data/ouronex.sqlite3
    venv/
```

现有生产 Nginx 文档根目录是 `/opt/ouronex-official-website/current/public`，账户接入继续使用该路径。旧草案里的 `/srv/ouronex` 是通用示例路径，这里改用现有 `/opt/ouronex-official-website` 发布根目录。上图是未来应用接入所需的布局，部署时将同一版本的应用放在 `current/app/`，公开产物仍在其兄弟目录 `current/public/`。Django 从 `app/package-manifest.json` 读取公开文件清单。应用代码、配置、数据库、备份均置于公开根目录之外。

每次发布从清单重新生成新版本的 `public/`，再切换 `current`。旧版静态覆盖脚本只复制文件，已经下架的 `/news/` 文件会残留在被覆盖的目录中。

使用 Python 3.12 或更新版本创建独立虚拟环境，并安装 `app/backend/requirements.txt` 的固定依赖。在服务私有的环境文件中设置下列变量。将 `ouronex.ai` 与 `www.ouronex.ai` 同步配置到 Nginx `server_name`、证书 SAN 和以下变量。

```ini
OURONEX_ENV=production
OURONEX_SECRET_KEY=<独立生成的至少50字符的随机值>
OURONEX_ALLOWED_HOSTS=ouronex.ai,www.ouronex.ai
OURONEX_CSRF_TRUSTED_ORIGINS=https://ouronex.ai,https://www.ouronex.ai
OURONEX_TRUSTED_PROXY_IPS=127.0.0.1
OURONEX_DB_PATH=/opt/ouronex-official-website/shared/data/ouronex.sqlite3
OURONEX_SECURE_HSTS_SECONDS=0
OURONEX_WEB_LOGIN_MODE=preview
# 预览口令只在私有服务环境中配置，变量名为 OURONEX_LOGIN_PREVIEW_CODE。
OURONEX_DESKTOP_LOGIN_ENABLED=0
OURONEX_AUTH_TOKEN_TTL_SECONDS=0
```

环境文件仅允许运维和服务账号读取，SQLite 所在目录需允许服务账号写入。升级前备份已有数据库。在启用账户路由前，使用服务账号、同一套环境和虚拟环境，在 `current/app/backend` 中执行 `python manage.py migrate`、`python manage.py collectstatic --noinput`、`python manage.py check --deploy`。Nginx worker 需能读取现有公开根目录和生成的 `staticfiles/`。两个域名均验证 HTTPS 后再考虑启用 HSTS。

首次部署时，用同一虚拟环境和生产环境变量交互执行 `python manage.py createsuperuser`。从 `/login/` 解锁后，用这个管理员账号登录，Django 会跳转到 `/admin/`。需要变更默认令牌有效期时，修改 `OURONEX_AUTH_TOKEN_TTL_SECONDS` 并重启 Django 服务。已有令牌的期限可在后台的 Auth tokens 中单独修改。

systemd 服务核心配置如下。`waitress.serve()` 明确设置信任的代理头，以免 Waitress 清理 `X-Forwarded-Proto` 后触发 Django HTTPS 重定向循环。

```ini
[Service]
User=ouronex
Group=ouronex
WorkingDirectory=/opt/ouronex-official-website/current/app/backend
EnvironmentFile=/opt/ouronex-official-website/shared/config/ouronex.env
ExecStart=/opt/ouronex-official-website/shared/venv/bin/python -c "from waitress import serve; from backend.wsgi import application; serve(application, host='127.0.0.1', port=8000, threads=8, trusted_proxy='127.0.0.1', trusted_proxy_count=1, trusted_proxy_headers={'x-forwarded-for', 'x-forwarded-proto'}, clear_untrusted_proxy_headers=True)"
Restart=on-failure
```

Nginx 用 HTTPS 入口的 `$scheme` 和连接地址覆盖转发协议和客户端地址，Waitress 仅信任这一个回环代理。Django 由此识别安全请求、签发 Secure Cookie 并按客户端地址限流。如果入口前还有 CDN 或负载均衡，先核对源站 HTTPS 和可信客户端地址恢复，再采用片段。Waitress 端口保持在回环地址上。

## 合并 Nginx 配置

1. 确保腾讯云防火墙允许 TCP 443，每个域名的 `listen 443 ssl` 都使用匹配域名的证书和完整证书链。共用证书时两个域名可共用 HTTPS `server`，各用一套证书时分别配置。域名的 HTTP 入口可各用一个 `server`，将对应域名设为首个 `server_name`，并设置 `return 308 https://$server_name$request_uri;`。已有证书验证路由时，在其余请求的 `location /` 中设置跳转。
2. 将 `nginx-ouronex-accounts.conf` 安装为 `/etc/nginx/snippets/ouronex-accounts.conf`，将 `nginx-ouronex-django-proxy.conf` 安装为 `/etc/nginx/snippets/ouronex-django-proxy.conf`。宝塔等自定义布局按实际路径同步调整。片段分别在 HTTPS `server` 和代理 `location` 内加载。
3. 在两个域名的现有 HTTPS `server` 内、通用正则 `location` 前加入 `include /etc/nginx/snippets/ouronex-accounts.conf;`。检查同名 `location`、`^~` 前缀和 server 级 rewrite 是否抢先处理表中的账户路径。保留原公开根目录、静态规则和 early-access 路由。代理响应使用 `Cache-Control: private, no-store`。按 Nginx 默认 `add_header` 继承规则，把需继续生效的站点级自定义响应头（如 CSP）补入代理片段。CDN 同样应对动态路径绕过缓存。
4. 获准部署时先启动应用并备份现有站点配置，使用实际 Nginx 二进制执行 `nginx -t`，通过后重载并逐域名验收。账户入口回滚时恢复原站点配置，重新检查语法并重载。静态发布继续使用原发布流程。

| 路径 | 归属和预期 |
| --- | --- |
| `/login/`、`/register/`、`/password-reset/` | Django。生产默认预览时，匿名 GET 登录页返回 `200` 锁屏，注册和重置重定向登录。通过服务私有环境配置 `OURONEX_LOGIN_PREVIEW_CODE`。解锁后，正常表单及其 POST 在当前浏览器会话可用。发布时设置 `OURONEX_WEB_LOGIN_MODE=public` 并重启服务。 |
| `/dashboard/`、`/dashboard/usage/`、`/profile/`、`/profile/avatar/`、`/profile/security/`、`/logout/` | Django。匿名访问受保护页面跳转登录。普通账户登录默认经 `/dashboard/` 跳到 `/profile/`。网页登出为带 CSRF 的 POST。头像存取走 `/profile/avatar/`，文件上限 2 MiB，代理允许额外 multipart 开销。 |
| `/api/v1/auth/login/`、`/api/v1/auth/me/`、`/api/v1/auth/logout/`、`/api/v1/usage/` | Django。匿名 `GET /api/v1/auth/me/` 为 `401` JSON，有效会话或 Bearer 为 `200`。API 登录 POST JSON 签发 Bearer，预览期间默认返回 `403`，可显式设置 `OURONEX_DESKTOP_LOGIN_ENABLED=1`。API 登出 POST 吊销 Bearer。Usage GET 支持会话或 Bearer，POST 使用 Bearer。 |
| `/admin/…`、`/health/` | Django。管理员经网站登录页进入后台，匿名后台请求为 `404`。健康检查返回 `200` JSON。 |
| `/`、`/index.html`、`/assets/…`、现有模型等资源 | Nginx 从现有公开根目录提供。账户模板也引用 `/assets/site.css`、`/assets/pages/auth/forms.css` 等同源资源。 |
| `/static/…` | Nginx 从 `collectstatic` 目录提供，例如 `/static/admin/css/base.css` 为 `200` CSS，文件缺失为 `404`。 |
| `/early-access.html`、`/api/v1/early-access/` | 保留现有页面和提交边界。账户片段排除这两条路径。纯静态站的提交接口通常为 `404`。若以后单独启用提交功能，需要将页面和提交接口一并接入 Django，由 Django 给页面设置 CSRF Cookie。 |

### 静态 404 页面

`404.html` 的样式、脚本和链接都使用根路径（`/assets/…`、`/`），任意深度的缺失地址都能直接套用。在两个域名的 HTTPS `server` 内各加入 `error_page` 和精确 `location`，与账户片段并列放在通用正则 `location` 前。下例按两个域名各用一套证书书写，共用证书、共用 `server` 时只需加一次。

```nginx
server {
    listen 443 ssl;
    server_name ouronex.ai;
    # 现有 ssl_certificate、root /opt/ouronex-official-website/current/public、静态规则保持不变。

    # 不写 =200，缺失地址保留 HTTP 404 状态码，只替换响应正文。
    error_page 404 /404.html;

    # 精确匹配优先于正则 location。不设 internal，直接访问 /404.html 仍返回 200，便于预览样式。
    location = /404.html {
        try_files /404.html =404;
    }

    include /etc/nginx/snippets/ouronex-accounts.conf;
    # 现有通用正则 location（css/js/svg 等）……
}

server {
    listen 443 ssl;
    server_name www.ouronex.ai;
    # 现有配置同上。

    error_page 404 /404.html;

    location = /404.html {
        try_files /404.html =404;
    }

    include /etc/nginx/snippets/ouronex-accounts.conf;
    # 现有通用正则 location……
}
```

- `error_page` 写在 `server` 级，代理 `location` 也会继承，但 `ouronex-django-proxy.conf` 保持 `proxy_intercept_errors off;`。Django 返回的 `404`（如匿名 `/admin/`）、`401` JSON 等原样透传，API 的 JSON 语义不受影响。不要在代理片段中打开该指令。
- 仓库内 `nginx-ouronex.conf` 的 `location = /404.html { internal; }` 只适用于纯静态站。合并到生产时以上例为准，去掉 `internal`。
- 若 `404.html` 本身缺失，Nginx 默认不递归处理 `error_page`，回退为内置 404 页面，状态码不变。
- 合并后执行 `nginx -t`。获准部署后逐域名检查：`curl -sS -o /dev/null -w '%{http_code}\n' https://$domain/no-such-page` 应为 `404` 且正文为站点 404 页面，`https://$domain/404.html` 应为 `200`，匿名 `https://$domain/api/v1/auth/me/` 仍为 `401` JSON。

## 逐域名验收

获准部署后可用以下只读探测检查真实证书和入口。HTTP 应返回指向同域 HTTPS 的 `308` 并保留查询串。默认预览时，HTTPS 的登录页锁屏应返回 `200`，注册和重置应返回 `302`，匿名 `auth/me` 应返回 `401` JSON。

```bash
for domain in ouronex.ai www.ouronex.ai; do
    curl -sS -D - -o /dev/null "http://$domain/login/?next=/profile/"
    for path in /login/ /register/ /password-reset/; do
        curl -sS -o /dev/null -w '%{http_code} %{url_effective}\n' "https://$domain$path"
    done
    curl -sS -i "https://$domain/api/v1/auth/me/"
done
```

- 按上表用带尾斜杠的地址验收。出现循环跳转时检查 Nginx 协议头与 Waitress 的可信代理配置。
- 分别在两个域名测试注册、网页登录和登出。确认 `sessionid` 为 `Secure; HttpOnly; SameSite=Lax`，`csrftoken` 为 `Secure; SameSite=Lax`。用登录会话读取 `auth/me`，登出后恢复为匿名 `401`。Cookie 按域名独立。开启桌面登录时验证 Bearer 签发、读取、Usage 与吊销，动态响应应带 `no-store`。
- 在隔离环境用文件或内存邮件后端验证注册和重置验证码。确认重置后新密码可用，旧会话和旧 Bearer 失效。生产发码需要配置 SMTP 和授权发信地址，变量见 [Django 部署说明](../../docs/DEPLOYMENT.md#environment-configuration)。
- 检查主页、账户共享 CSS、admin CSS 和 early-access 页面。单独核对 early-access 提交路由仍按现有策略处理，并确认 `.env`、`package-manifest.json` 等私有路径未进入公开根目录。
