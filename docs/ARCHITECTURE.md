# 网站代码架构

```text
公开 HTML ──> site.js ──> assets/shared/
首页 HTML ──> home.js ──> assets/pages/home/ ──> assets/shared/
登录与注册 ──> Django 账号模板 ──> site.js、auth-bg.js、共用表单样式
Django 公共路由 ──> package-manifest.json ──> 公开 HTML 与资源
```

静态页按原路径发布，浏览器直接加载 ES 模块。Django 继续处理登录、注册、会话、账号页面和认证 API。公开页面及其资源由发布清单授权，Django 模板通过后端渲染。

## 文件职责

| 位置 | 职责 |
| --- | --- |
| `index.html` | 首页内容、栏目锚点和功能模块入口 |
| `early-access.html`、`terms.html`、`privacy.html`、`404.html` | 各自的内容与页面脚本入口 |
| `assets/site.js` | 装配公共导航、页脚链接、显现效果和会话入口 |
| `assets/shared/header.js` | 移动菜单、焦点恢复和阅读进度。页面可用 `data-site-scroll` 声明自己的滚动容器 |
| `assets/shared/session-link.js` | 从 Django `/api/v1/auth/me/` 读取会话并渲染账号入口 |
| `assets/shared/tabs.js` | 页签选择、键盘交互、ARIA 状态和深链接 |
| `assets/shared/backgrounds.js` | 首页与账号表单共用的 SVG 清单、下载和 DOM 挂载 |
| `assets/shared/pointer-light.js`、`font-preload.js`、`reveal.js` | 指针光效、中文字体预加载及基础显现效果 |
| `assets/home.js` | 装配首页和导航，保留现有 `OuroHome` 调试接口 |
| `assets/pages/home/scene-controller.js` | 协调滚动、场景时钟和焦点 |
| `assets/pages/home/scene-metrics.js`、`assets/home-scene-clock.js` | 滚动区间、进度计算和动画状态。Node 可直接执行 |
| `assets/pages/home/scene-elements.js`、`sections.js` | DOM 元素分类、栏目查询和滚轮交互判定 |
| `assets/pages/home/feature-tabs.js`、`application-tabs.js` | 功能页签切换动画、Solutions 同源 iframe 的页签接口 |
| `assets/pages/home/section-resources.js`、`business-flow.js` | 按可见性加载嵌入页面、图片和企业流程图 |
| `assets/pages/home/backgrounds.js`、`carousel.js` | 首页背景布局和可选轮播 |
| `assets/shared/availability.js` | 首页和公共页共用的原生提示 |
| `backend/templates/accounts/`、`assets/pages/auth/forms.css` | Django 表单、共用消息和样式。登录与注册各自管理字段和提交 |
| `backend/templates/components/` | 语言开关和页脚社交按钮的源片段 |
| `backend/accounts/`、`backend/backend/public_site.py` | 账号及 API 逻辑、公开发布清单的读取与文件服务 |

## 一次页面交互

用户在 Features 选择页签时，通用页签模块更新 `aria-selected` 和焦点，并发出 `ouronex:tabchange`。首页页签模块处理切换动画，场景控制器读取选中的阶段，资源模块在对应栏目进入可见范围时加载 iframe。Solutions 通过同源 iframe 的阶段接口传递选择，只把阶段状态交给场景控制器。

登录通过 Django 表单 POST。模板共用页头、资源清单、消息和表单样式，账号处理逻辑留在 Django。公共页头只读取会话状态。

## 修改与验证

| 改动 | 源文件与验证 |
| --- | --- |
| 共用语言开关或社交图标 | 修改 `backend/templates/components/`，运行 `python scripts/sync_site_components.py` 同步静态页。Django 页头直接包含语言开关片段 |
| 新增或调整首页功能 | 在 `assets/pages/home/` 实现，通过 `assets/home.js` 接入。共用模块可供页面引用 |
| 修改登录和注册 | 表单字段写在各自模板，共用资源由 `_auth_assets.html` 管理。运行 Django `accounts` 测试 |
| 修改词典 | 修改 `assets/i18n/*.json`，运行 `python scripts/i18n_compile.py` 和 `python scripts/i18n_audit.py`。审计会展开 Django 模板片段 |
| 新增、更新或退役公开文件 | 同步 `package-manifest.json` 的路径、长度和 SHA-256，并用 `Build-PublicSite.ps1` 验证发布内容 |

`node tests/architecture.mjs` 检查模块依赖方向、循环、可达性及公开清单，并在 Node 中运行场景计算与时钟。`python scripts/sync_site_components.py --check` 检查静态片段与源文件是否一致。

`tools/` 下的构建项目生成企业流程图和独立工程演示资源，浏览器从发布清单中的产物路径加载。各自的构建命令见相应工具目录，生成文件由发布清单记录。
