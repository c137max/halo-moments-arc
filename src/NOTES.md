# 瞬间 · 弧面玻璃切片 —— 原型说明

本地静态原型，单文件可运行，数据为 `https://yijianhao.cn/apis/api.moment.halo.run/v1alpha1/moments?page=0&size=50`
的真实抓取结果（33 条，2022-11-13 → 2026-11-26，含 20 张 medium 图片 + 1 张正文内嵌 ipfs 图）。
运行时不发任何请求（图片除外，外链图片失败有占位，不会破坏布局）。

```
moments-proto/
├── index.html      ← 交付物：单文件原型（数据已内联）
├── NOTES.md        ← 本文
├── app.js          ← 原型脚本源文件（构建时内联进 index.html）
├── template.html   ← 原型 HTML/CSS 模板源文件
├── build.py        ← 抓取结果 → index.html 的编译脚本
├── moments.json    ← 接口原始响应（未改动）
└── shots/          ← 自检截图 01~07
```

打开方式：

```bash
cd moments-proto && python3 -m http.server 8765   # → http://127.0.0.1:8765/index.html
```

直接双击 `index.html`（file://）也能跑：脚本、样式、数据全部内联；只有 `history.replaceState` 在
file:// 下会被浏览器拒绝，深链写入静默失败（读取 `#moment-xxx` 仍然有效）。重新生成用 `python3 build.py`。

---

## 1. 3D 数学

圆柱轴竖直，半径 `R = 1440px`，每片固定 `8°`，第 i 片相对当前浮点位置 `pos` 的角位移：

```
θ_i = (i - pos) * 8°
x   = R·sinθ
z   = R·cosθ - R          （相对弧心，即当前片 z=0）
```

CSS 侧：

```css
.deck { transform: translateZ(-1440px); transform-style: preserve-3d; }  /* 把弧心推到屏幕后方 */
.slice { transform: translate(-50%,-50%) rotateY(θ) translateZ(1440px); }
```

`translateZ(-R)` 加在容器上、`translateZ(+R)` 加在卡片上，两者抵消，使 θ=0 的卡片正好落在
`z = 0` 平面（不被透视放大），而两侧卡片自然后退 `R(cosθ-1)`：θ=32° 时 z = -219px。

> **与需求文案的一处偏差（有意为之）**：需求写的是 `rotateY(-θ)`。按 CSS 的 Y 轴旋转矩阵
> `x' = cosθ·x + sinθ·z`，`rotateY(+θ) translateZ(R)` 才得到 `x = R·sinθ`（右侧卡片在右边）；
> 取 `-θ` 会让 i>pos 的卡片跑到左边、整圈反向。因此实现里用 `rotateY(+θ)`，其余公式不变。

前移与缩放：

| 状态 | translateZ | scale | 说明 |
|---|---|---|---|
| 当前片（堆叠态） | `R + 110` | 1 | 视觉放大 ≈ 1.038（perspective 3000） |
| 当前片（聚焦态） | `R + 190` | 1 | ≈ 1.068，接近需求里的「前移 160 / scale 1.05」 |
| 非当前片 | `R - min(|Δ|,4)*9` | `1 - |Δ|*0.026`（下限 0.895） | 沿各自法线后退，制造景深 |

`perspective: 3000px` 是刻意开大的：弧面弯曲主要靠 `rotateY` 表达，透视只负责轻微收敛，
避免广角畸变把卡片拉成梯形。

## 2. 状态机

只有一个浮点 `pos` 是真值，其余全是派生：

```
wheel / 拖拽 / ← → / 刻度条拖动 / 点击切片
        ↓
   pos（拖拽时直接写；其余走 target）
        ↓  rAF 临界阻尼弹簧
   target ──► pos        vel += (target-pos)*0.14; vel *= 0.755
        ↓
   cur = round(pos)  →  aria-current / 读数 / hash
   focusIdx          →  哪一片展开（聚焦时不再跟随 pos，避免转场中反复切宽高）
```

- **滚轮**：`deltaY` 累加到 46px 触发一步，75ms 冷却（触控板不会连跳）。
- **拖拽**：`232px ≈ 1 片`，按下即接管 `pos`，松手 `target = round(pos + 惯性)`；
  惯性只取 90ms 内的最后速度，×2.2 且上限 ±2.5 片（否则轻甩就飞出去五六片）。
- **刻度条**：直接写 `pos`（不做弹簧），松手吸附整数，手感是「手转圆柱」而不是「翻页」。
- **聚焦态下的滚轮**：先让正文容器滚动，滚到边界才翻片（`overscroll-behavior: contain`）。
- 弹簧是欠阻尼的（阻尼比 ≈0.38），会轻微过冲，转场末尾有一点点「回弹」的物理感。

## 3. 两级信息密度

| | 堆叠态 | 聚焦态 |
|---|---|---|
| 尺寸 | 320 × clamp(352, 50vh, 420) | clamp(432, 36vw, 520) × clamp(452, 60vh, 552) |
| 内容 | 年份 / 月.日 / 星期·时刻 / 首句摘要（5 行截断）/ 有图时的 82px 缩略气泡 | 完整 `<p>` 结构 + 全部图片 + 赞/评论/序号/原文链接 |
| 排版 | 摘要 13.5px / 1.78，`max-width:180px` | 15px / 1.8，容器 451px → **每行 30 字**，左对齐 |

摘要不是简单 `slice(0,40)`，而是「取整句、至少 34 字、最多 64 字」，避免出现「吃醋」这种
一句话摘要撑不满版面的情况（`build.py: first_sentence()`）。

宽度/高度用 CSS 变量做过渡（`.62s cubic-bezier(.22,.61,.16,1)`），两个内容层绝对定位重叠、
靠 opacity 交叉淡入淡出，所以展开始终不会出现内容跳行。

## 4. 玻璃质感（关键）

四层叠出来，缺一层就变成「半透明灰块」：

1. **本体**：`linear-gradient(157deg, rgba(255,255,255,.078), .022, rgba(150,180,215,.03))`，
   边框 `1px rgba(255,255,255,.125)`。
2. **边缘**：`inset 0 1px 0 rgba(255,255,255,.13)`（顶）+ `.04`（底）+ `.05`（左），
   加 `.slice__edge::before` 一条左右渐隐的 1px 顶光，`.slice__edge::after` 56px 高的顶面白雾。
3. **色温**：`--age`（0 最新 → 1 最旧）驱动一层冷调叠加（`opacity: age*.82`，越老越冷越暗）；
   `--warm` 只给最新 16% 的几条上一层琥珀色径向光。两者都是静态颜色，不参与逐帧计算。
4. **投影**：`0 34px 54px -30px rgba(0,0,0,.95)` 当接触阴影，另有 `.floor` 一层径向渐变
   模拟「桌面」，让整排气片感觉是立着的而不是飘着的。

hover 扫光：`::before` 一条 44% 宽的斜向白光，`translateX(-34% → 330%)`，`.95s`，仅在
`@media (hover:hover)` 下启用（触屏不会误触发）。

## 5. 性能取舍

- **同时可见 ≤ 9 片**：`|i-pos| > 4.6` 直接 `visibility:hidden`，并跳过后续样式写入
  （缓存 `_vis`，避免每帧重复 set）。
- **逐帧只写 2 个属性**：`transform` + `opacity`。亮度/色温全靠静态 CSS 变量和叠加层，
  不用 `filter`（逐帧 `filter: brightness()` 在中低端安卓上是灾难）。
- **`backdrop-filter` 只给聚焦那一片**，而且写在 `body.is-focused .slice.is-focus` 下：未聚焦时
  元素 `visibility:hidden`，不产生 33 个 backdrop 图层。
- 没用 `will-change`：`translateZ` 本身就会提升为合成层，33 个常驻 `will-change` 只会吃显存。
- 卡片是 `transform-style: flat`，只有 `.deck` 是 `preserve-3d` —— `overflow:hidden` 在
  preserve-3d 元素上是无效的，玻璃片必须保持 flat 才能裁圆角。
- 没有换行时的重排：摘要区固定 `max-width` + `-webkit-line-clamp`，字数是设计好的，
  不会因为某条内容特别长而撑高整排。

## 6. 交互与可访问性

- 每片 `div[role=button][tabindex=0]`（不是 `<button>`：内部还要放一个真正的 `<a>原文</a>`
  和可聚焦的滚动容器，`button` 里嵌交互元素是非法结构）。Enter / Space 触发，`focusin` 时
  自动把它转到前台。
- Tab 顺序即时间顺序；焦点环用 `:focus-visible`（`border-color` 提亮 + 1px 外描边），
  鼠标点击不出现。
- `←` `→` 翻片，`Home` `End` 跳首尾，`Esc` 退出聚焦（列表视图下 `Esc` 回到弧面）。
- 每片 `aria-label` = 「2026 年 11 月 26 日，爷爷的房顶是铁皮的。…」，`aria-current` 标记当前，
  刻度条 `role=slider` 带 `aria-valuenow/valuetext`，读数区 `aria-live=polite`。
- 深链 `#moment-<name>`：载入即定位并展开；每次 `cur` 变化同步 `history.replaceState`
  （file:// 下被拒则静默跳过，不弹错）。

## 7. 响应式与降级

| 条件 | 行为 |
|---|---|
| `≤768px` | 关掉 `perspective`，`.deck` 变 `display:flex; overflow-x:auto; scroll-snap-type:x mandatory`，卡片 86vw、`transform:none !important`；原生滑动 + `scroll` 事件回写 `cur`；聚焦态原地展开（不缩放，正文直接铺开） |
| `prefers-reduced-motion: reduce` | 不位移、不旋转：所有片叠在同一位置，只做 opacity 交叉淡入淡出；雨丝、扫光、骨架呼吸动画全部停 |
| 图片 404 / 被墙 | `<img>` 的 error → 父层 `.is-broken`，显示 16:10 灰占位 + 「影像未能载入」；`img { display:none }`，不撑破卡片。正文内嵌的 `<img>` 会被 JS 自动包进同样的 `.f-media` 结构 |
| JS 关闭 | `<noscript>` 提示；列表视图虽然是同一套 JS 渲染，但也可以改造成纯 Thymeleaf 直出 |
| 首屏 | `.skeleton` 是一个 760×132 的椭圆描边（只有上边缘亮），呼吸 3.4s；首帧画完即淡出——原型数据内联所以几乎瞬间，生产环境数据量大时它正好盖住 HTML 解析那段时间。没有转圈 spinner |

## 8. 移植进 theme-liuguang

目标：**Thymeleaf 直出数据，JS 只接管动画**。原型里的 `build.py`（清洗 HTML、算摘要、算
年月/星期、算 age）在生产环境里可以全部省掉——这些都能在浏览器里从 DOM 算，服务端只负责
把原始 `<p>` 和图片 URL 吐出来。

### 8.1 `templates/moments.html`

保留主题原有的 `header/footer` fragment，只替换内容区。关键是给 JS 留一份「原始数据 DOM」：

```html
<div th:replace="~{fragments/header :: header}"></div>

<main class="marc" id="moment-arc" data-origin="https://yijianhao.cn">
  <!-- 玻璃片由 JS 生成，这里只放数据源；hidden 不占位 -->
  <div class="marc__src" hidden>
    <article class="m-src" th:each="m, st : ${moments}"
             th:attr="data-name=${m.metadata.name},data-time=${m.spec.releaseTime}">
      <!-- 正文：单作者博客可直接 utext；多作者请先过一遍 Halo 的 HTML 清洗 -->
      <div class="m-src__body" th:utext="${m.spec.content.html}"></div>
      <template th:each="md : ${m.spec.content.medium}"
                th:if="${md.type == 'PHOTO'}">
        <i class="m-src__photo" th:attr="data-url=${md.url}"></i>
      </template>
      <i class="m-src__stats"
         th:attr="data-up=${m.stats != null ? m.stats.upvote : 0},
                  data-comments=${m.stats != null ? m.stats.totalComment : 0}"></i>
    </article>
  </div>

  <header class="marc__head">…</header>
  <div class="marc__stage" id="marcStage">
    <div class="marc__deck" id="marcDeck"></div>
    <div class="marc__skeleton">…</div>
  </div>
  <div class="marc__timeline">…</div>
  <nav class="marc__switch">…</nav>
  <section class="marc__list" id="marcList" hidden></section>
</main>

<script th:src="@{/assets/js/moment-arc.js}" defer></script>
```

取数（按你主题里 moment 插件实际暴露的 Finder 名替换，下面这行是常见写法）：

```html
<!-- 控制器/模板里 -->
<div th:with="page = ${momentFinder.list(0, 60)}"
     th:each="m : ${page.items}">…</th:each>
```

拿不到 `stats` 也没关系：列表接口多数情况下不带统计，**聚焦时按 name 拉一次详情**即可
（`/apis/api.moment.halo.run/v1alpha1/moments/{name}` 返回 `stats.upvote` / `stats.totalComment`，
原型已实测；前端做个 `Map<name, stats>` 缓存，同一片只请求一次）。

### 8.2 `assets/js/moment-arc.js`

把 `app.js` 改三处，其余照搬：

1. **去掉 `JSON.parse(#moments-data)`**，改成读 `.m-src` 节点：
   ```js
   const items = [...document.querySelectorAll('.m-src')].map(el => ({
     name: el.dataset.name,
     time: new Date(el.dataset.time),          // 服务端给 UTC，前端按 Asia/Shanghai 显示
     html: el.querySelector('.m-src__body').innerHTML,
     photos: [...el.querySelectorAll('.m-src__photo')].map(i => i.dataset.url),
     upvote: +el.dataset.up || 0,
     comments: +el.dataset.comments || 0,
   }));
   ```
2. **摘要/年龄/年份本地算**：`snippet` 用 `el.textContent` 按 `[。！？]` 切句；`age = i/(n-1)` 照抄。
3. **包一层 init**，别污染全局：
   ```js
   window.MomentArc = { init(root){ … } };
   document.addEventListener('DOMContentLoaded', () => {
     const root = document.getElementById('moment-arc');
     if (root) MomentArc.init(root);
   });
   ```

CSS 前缀建议统一改成 `.marc-*`（原型里是 `.slice/.deck/.stage` 这类通用名，直接进主题会撞车）。
变量（R、STEP、CULL、232px/片、46px/格）集中在文件顶部的常量区，改手感只改那一处。

### 8.3 `assets/css/moment-arc.css`

把 `template.html` 里 `<style>` 的内容整段搬过去，做三件事：

- 所有选择器加 `.marc` 前缀作用域；
- `:root` 上的变量改成 `.marc { --marc-cw-brief: … }`；
- 主题若已有 `body{overflow:hidden}`/固定 header，检查 `.marc` 的 `height:100dvh` 是否会跟
  主题的滚动容器打架——原型是整页独占的，进主题后建议改成 `height: calc(100dvh - var(--header-h))`。

### 8.4 上线顺序建议

1. 先只加「列表视图」（纯 Thymeleaf 直出气泡卡），确认数据/样式没问题；
2. 再加弧面视图，用 `?arc=1` 或主题设置项做开关，默认列表；
3. 观察一周再切成默认；
4. `moment-arc.js` 加载失败时（`defer` + try/catch）自动回落到列表——别让 3D 成为唯一入口。

### 8.5 移植时的坑

- **UTC**：`spec.releaseTime` 是 UTC。原型在构建时统一 +8（`2026-11-25T16:12Z` → `11-26 00:12`）。
  移植后要么后端转，要么 `toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })`，别直接用 `getMonth()`。
- **iOS Safari**：`preserve-3d` 里的 `backdrop-filter` 会闪黑/整层消失。建议
  `@supports (-webkit-touch-callout: none)` 里把聚焦片的 `backdrop-filter` 关掉，只留渐变——视觉损失很小。
- **`overflow:hidden` + `preserve-3d`**：圆角裁剪会失效。玻璃片必须 `flat`，只有容器 3D。
- **滚轮劫持**：`wheel` 必须 `{passive:false}` 且只在弧面视图里 `preventDefault`，
  列表视图/其它页面绝不能拦，否则整站滚不动。
- **条目会变多**：现在 33 条全量渲染没问题；超过 ~80 条建议只渲染 `pos ± 6` 邻域，
  或者按年份分页（圆柱只装一年，刻度条切换年份）。
- **hash 命名**：`#moment-<name>` 和 Halo 详情页路由 `/moments/<name>` 是两套东西，
  原型里「原文 ↗」链到 `/moments/<name>`；如果主题以后也监听 hash，注意别互相抢。

## 9. 自检记录（都是实跑过的）

> 调试钩子：`window.__moments = {state, data, goTo, paint, setView}`（上述断言就是用它的）。
> 它只是自检便利，移植时可以整段删掉。

```bash
$ python3 -m http.server 8765 &
$ curl -s -o /dev/null -w '%{http_code} %{size_download}' http://127.0.0.1:8765/index.html
200 64568

$ node --check app.js
OK
$ # 抽出内联脚本再校验
$ node --check _check.js
inline OK
```

浏览器（Chromium，1440×900 / 390×844）实测：

| 项 | 结果 |
|---|---|
| console 错误 | `[]`（error / unhandledrejection / console.error 三类都挂了捕获器） |
| 切片数量 | 33，`role=button tabindex=0` 33/33 |
| 滚轮 / ← → | `cur` 0→3，hash 同步 `#moment-moment-sjnNY` |
| 拖拽 280px | `pos` 1.21 → 松手吸附 1（停手后无惯性误跳） |
| 刻度条拖动 | `pos` 20.8 → 吸附 21，刻度气泡 `2023.08`，读数 `2023 / 08` |
| 点击 / Enter | 展开聚焦片，`body.is-focused`，正文 451px 宽、30 字/行、行高 27px(1.8) |
| Esc | 退出聚焦（`is-focused` 移除） |
| 深链 `#moment-moment-hwUVs` | 载入即 `cur=6 focus=true`，目标片带 `.is-focus` |
| 列表视图 | 33 张气泡卡，切换后 `.stage/.timeline` 隐藏 |
| 390px | `transform:none`、`scroll-snap-type:x mandatory`、卡宽 335px、无旋转错乱 |
| reduced-motion | 可见卡 1 张、`transform` 无旋转分量 |
| 坏图 | ipfs 正文图失败 → 470×295 占位块，「影像未能载入」可见，卡片布局不塌 |
| file:// | 33 片正常渲染，0 报错 |

截图见 `shots/`：`01-stack`（堆叠）、`02-arc-mid`（中段弧面）、`03-focus`（聚焦）、
`04-list`（列表）、`05-focus-photo`（聚焦 + 图片 + 赞/评论/序号）、`06-focus-inline-img`（正文内嵌图坏掉的占位）、
`07-mobile`（390px 轮播降级）。
