# Halo Moments Arc

把 Halo 2.x 的「瞬间」页做成**液态玻璃（Liquid Glass）弧形切片**：整体是一个朝向读者的透明圆柱体，卡片是带厚度、折射边与镜面高光的流动玻璃砖，背景是松石色极光幕与缓慢漂浮的极光尘。

线上效果：<https://yijianhao.cn/moments>

![desktop](screenshots/desktop.jpg)

## 特性

- **3D 圆柱排布**：每片 28°、半径 640px，相邻棱柱之间留出 6–10px 缝隙；卡片本体是 DOM，文字可选中、可复制、可被搜索引擎抓取
- **手绘体**：本地打包 LXGW 文楷 woff2 子集（GB2312 + 页面字符，OFL-1.1），系统文楷 / 手札 / 楷体兜底；不引外链、不加载第三方字体服务
- **卡片比例**：折叠卡缩短至 `300 × clamp(300px,38vh,350px)`，底部用大号日期水印作视觉锚点；聚焦卡高度随内容撑开，超过 `min(76vh,620px)` 才在正文区滚动
- **列表视图**：≤1199px 单列 780px 阅读栏，≥1200px 双列 1060px 网格，兼顾桌面宽度与行宽
- **液态玻璃材质**：低 alpha 冷色底液 + 方向性镜面高光 + 局部加厚顶边 + 1px 锥形渐变折射边（薄荷/玫瑰金/长春花蓝）+ 指针跟随高光；描边与投影减重，玻璃砖保留三层侧壁（`translateZ -2/-4/-6px`）
- **毛玻璃**：只有聚焦片挂 `backdrop-filter: blur(22px) saturate(180%)`，其余片用半透明底液与内联 SVG 噪点做磨砂；控件（读数条、视图切换、返回、列表气泡）使用轻量玻璃胶囊
- **极光背景**：松石底色上叠薄荷 / 长春花蓝 / 玫瑰金三条极光绸带，底部压一层玫瑰金地平线；纯 transform 缓慢漂移，`prefers-reduced-motion` 下全部静止
- **Canvas 2D 极光尘**：远/中/近三层视差，缓慢下沉、在极光带内提亮，不落地、不生成涟漪
- **WebGL2 极光幕**：手写全屏 shader（双横向光带 + 3 八度 fbm 噪声），零第三方依赖
- **性能自愈**：启动后 3 秒实测 fps，低于 45 自动关掉 WebGL 退回 2D 极光底光；`prefers-reduced-motion` 只画静态帧
- **交互**：滚轮 / 拖拽 / 方向键转动，点击展开（宽高过渡，不再缩放卡片与文字），鼠标跟随倾斜（±3.5°），深链 `#moment-xxx`，刻度条拖拽
- **移动端降级**：≤768px 变成 scroll-snap 横向卡片，关闭毛玻璃

---

## 一、先看效果（不用装任何东西）

仓库里的 `demo/index.html` 是构建好的单文件，**双击直接用浏览器打开**即可。

> demo 里用的是 **3 条示例数据**（示例用户 + 占位文案），不是真实瞬间。想换成自己的数据，看下一节。

---

## 二、接到你自己的 Halo

### 1. 确认接口可用

站点开着时，这条应该直接返回 JSON（**无需登录**）：

```bash
curl "https://你的域名/apis/api.moment.halo.run/v1alpha1/moments?page=0&size=50"
```

⚠️ 是 `api.moment`，不是 `moment`。`/apis/moment.halo.run/...` 是 console 接口，匿名访问会 302 跳登录。

### 2. 安装主题

`halo/` 已经是一个可直接安装的完整主题（Halo 2.26+）：

```
halo/
├── theme.yaml
└── templates/
    ├── moments.html
    ├── index.html / post.html / page.html
    └── assets/
        ├── css/moments-arc.css
        ├── js/moments-arc.js
        └── fonts/LXGWWenKai-subset.woff2
```

把 `halo/` 压成 zip，在后台「外观 → 主题 → 安装」上传，或直接放进站点的 `themes/` 目录后重新加载。启用主题并启用 moment 插件后，`/moments` 就会用 `templates/moments.html` 渲染。

> Halo 2.27 的主题静态资源从 `templates/assets/` 提供，URL 仍是 `/themes/<name>/assets/...`；不要把 `assets/` 放在主题根目录。

### 3. 改接口地址

`halo/templates/moments.html` 里有一行指定接口地址。**同域部署时保持相对路径即可**，站点 origin 会自动跟随当前域名（图片补全和原文链接都靠它）：

```html
<script>window.__ARC_LIST_API='/apis/api.moment.halo.run/v1alpha1/moments';</script>
```

### 4. 让模板生效

静态资源是用 `?v=${theme.spec.version}` 引的，所以**改版本号就能清缓存**：

```yaml
# theme.yaml
spec:
  version: 1.0.1     # 随便 +1
```

然后在后台 **外观 → 主题 → 重新加载**，或者调 API：

```bash
curl -X PUT -H "Authorization: Bearer <你的PAT>" \
  "https://你的域名/apis/api.console.halo.run/v1alpha1/themes/<主题名>/invalidate-cache"
curl -X PUT -H "Authorization: Bearer <你的PAT>" \
  "https://你的域名/apis/api.console.halo.run/v1alpha1/themes/<主题名>/reload"
```

> PAT 必须是完整令牌（`pat_eyJ...` 那种量级）。只有 11 位的占位符会返回 **302 + `authentication_required`**。

### 5. 验证

```bash
curl -s https://你的域名/moments | grep -o "moments-arc\.js?v=[0-9.]*"
```

出现新版本号 = 模板已生效，再打开页面看切片有没有渲染出来。

---

## 三、本地改造（改样式 / 改逻辑）

```bash
cd src
python3 build.py              # 读 moments.json → 生成 src/index.html
cp index.html ../demo/        # 想更新 demo 就拷过去
```

`build.py` 做四件事：UTC → Asia/Shanghai 时区换算、正文 HTML 清洗（去 `script/style/on*` 内联样式）、把 `/upload/...` 相对图片补全为绝对地址、把本地字体以 data URI 内嵌进单文件。

字体使用 **LXGW WenKai v1.530**（OFL-1.1）子集：GB2312 常用字 + 页面字符 + 拉丁/标点，文件在 `src/fonts/` 与 `halo/templates/assets/fonts/`，许可证随附 `OFL.txt`。Halo 主题通过 `@font-face` 加载 `../fonts/LXGWWenKai-subset.woff2`；demo 单文件则内嵌 base64，不依赖外部字体服务。

想用真实数据调试：把接口返回的 JSON 原样存成 `src/moments.json`，再跑一次 `build.py`，格式不用改。

---

## 四、可调参数

### 排布与卡片

| 位置 | 变量 | 默认 | 说明 |
|---|---|---|---|
| `moments-arc.js` | `STEP` | `28` | 每片角度（度），调大 → 缝隙更大、可视片数更少 |
| `moments-arc.js` | `RADIUS` | `640` | 圆柱半径（px），**必须与 CSS 的 `--radius` 一致** |
| `moments-arc.js` | `PERSPECTIVE` | `3000` | 透视距离，越小弧度越夸张 |
| `moments-arc.js` | `PUSH_FOCUS` | `80` | 聚焦片抬起高度（与当前片同 z，避免文字透视放大） |
| `moments-arc.css` | `--cw-brief` / `--ch-brief` | `300px` / `clamp(300px,38vh,350px)` | 折叠态卡片尺寸（已缩短，减少底部空白） |
| `moments-arc.css` | `--cw-focus` / `--ch-focus` | `clamp(420px,36vw,520px)` / `min(76vh,620px)` | 聚焦卡宽度 / 最大高度；实际高度随内容，超上限正文滚动 |

### 配色（都在 `.moments-arc-page` 的 CSS 变量里）

| 变量 | 默认 | 用途 |
|---|---|---|
| `--rim-rgb` | `236,255,250` | 棱边发光（冷白） |
| `--ice-rgb` | `150,240,220` | 薄荷冰高光 |
| `--blue-rgb` | `90,190,180` | 体内青 |
| `--glow-rgb` | `26,120,105` | 背景深青辉光 |
| `--bg-top` / `--bg-bottom` | `#03100E` / `#08201C` | 背景渐变 |
| `--lamp-rgb` | 跟随 `--rim-rgb` | 极光尘被光带提亮时的颜色 |
| `--glass-fill` | `rgba(4,20,18,.36)` | 液态玻璃本体底色（alpha 越低越透） |
| `--prism-a` / `--prism-b` / `--prism-c` | 薄荷 / 玫瑰金 / 长春花蓝 | 折射边、底部溢色与虹彩光带 |
| `--glass-fill-strong` | `rgba(3,15,14,.56)` | 聚焦片加厚时的玻璃底色 |

想换回冷蓝：把 `--ice-rgb` / `--blue-rgb` / `--glow-rgb` 改回蓝色族，并同步 `moments-arc.js` 里极光尘 `palette` 与 shader 的颜色常量。

### 氛围层

- 极光尘数量按设备三档自动降级（`hardwareConcurrency` / DPR）
- 极光幕的 shader 成本主要来自 3 八度 fbm；`STEPS = 32` 仅保留在统计接口里兼容旧版，不参与当前 shader 循环
- 想彻底关极光幕：URL 加 `?vol=0`，自动退回 Canvas 2D 极光底光

---

## 五、URL 参数

| 参数 | 作用 |
|---|---|
| `?vol=0` | 强制关闭 WebGL 极光幕，退回 2D 极光底光 |
| `?vol=1` | 强制开启（移动端默认也开） |
| `?volhold=1` | 跳过 fps 自检并保持一帧，用于无 GPU 环境截图验收 |
| `?card=a` | 切回 A 版缩略图玻璃卡（默认是 B 版图片全幅海报卡），用于对比 |

---

## 六、实测数据（1440×900，无 GPU 的软件渲染环境）

| 项 | 值 |
|---|---|
| 首屏可见切片 | 9 片（当前 + 左右各 4），全部在视口内 |
| 卡片缝隙 | ≈9px |
| `backdrop-filter` 元素数 | 默认 0 / 聚焦 1 |
| 拖动选中字符数 | 0（聚焦后正文仍可选中复制） |

---

## 七、已知限制

- **SEO 块只含第一页**：模板拿到的 `${moments.items}` 只有 10 条（Halo 默认分页）。要全量需另做 sitemap 或让插件暴露全量变量。
- **无 GPU 环境**：`backdrop-filter` 在纯软件合成下会掉到 30fps 左右，是环境限制不是代码问题。
- **聚焦态成本最高**：整页最大开销是放大后那块卡的实时模糊，低端机可把 `--cw-focus` 调小。
- 需要 `backdrop-filter`、CSS 3D `transform`、`PointerEvent`；WebGL2 不可用时自动降级，不会白屏。

---

## 目录

```
src/            原型源文件（本地开发）
  template.html   页面骨架 + 样式
  app.js          与 halo 版同一份实现，额外支持内联数据
  build.py        moments.json → 单文件（内嵌字体）
  moments.json    3 条示例数据（Halo 公开接口的返回格式）
  fonts/          LXGW 文楷子集 + OFL 许可证
  NOTES.md        设计笔记与技术决策
halo/           可直接安装的完整主题（theme.yaml + templates）
  theme.yaml
  templates/moments.html
  templates/index.html / post.html / page.html
  templates/assets/css/moments-arc.css
  templates/assets/js/moments-arc.js
  templates/assets/fonts/LXGWWenKai-subset.woff2
  templates/assets/fonts/OFL.txt
demo/index.html 构建产物，双击可看
screenshots/    截图
```

## License

代码 MIT。内置字体 LXGW WenKai 采用 SIL Open Font License 1.1，许可证见 `halo/templates/assets/fonts/OFL.txt`（`src/fonts/OFL.txt` 同）。
