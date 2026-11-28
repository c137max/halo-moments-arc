# Halo Moments Arc

把 Halo 2.x 的「瞬间」页做成**横向弧形堆叠的玻璃切片**：整体是一个朝向读者的透明圆柱体，卡片是带厚度、棱边发光的玻璃砖，背景是冷色逆光 + 粒子雨。

线上效果：<https://yijianhao.cn/moments>

![desktop](screenshots/desktop.jpg)

## 特性

- **真 3D 圆柱排布**：33 片 × 8° 首尾闭合，任意位置左右都对称有片；卡片本体是 DOM，文字可选中、可复制、可被搜索引擎抓取
- **玻璃砖材质**：三层侧壁（`translateZ -2/-4/-6px`）+ 竖直棱边发光 + 面内冷暖渐变 + 底部投影
- **毛玻璃**：只有聚焦片挂 `backdrop-filter: blur(14px)`，其余片用内联 SVG 噪点做磨砂，成本可控
- **Canvas 2D 粒子雨**：远/中/近三层视差，光锥内雨滴提亮，地面有涟漪
- **WebGL2 体积光**：手写全屏 shader（32 步光线步进 + fbm 噪声），无第三方库
- **性能自愈**：启动后 3 秒实测 fps，低于 45 自动关掉 WebGL 退回 2D 光晕；`prefers-reduced-motion` 只画静态帧
- **交互**：滚轮/拖拽/方向键转动，点击放大（1.28×），鼠标跟随倾斜（±3.5°），深链 `#moment-xxx`，刻度条拖拽
- **移动端降级**：≤768px 变 scroll-snap 横向卡片，关闭毛玻璃

## 目录

```
src/            原型（单文件构建，本地开发用）
  template.html   页面骨架 + 样式
  app.js          全部交互与渲染逻辑
  build.py        把 moments.json 编译成单文件 index.html
  moments.json    瞬间数据快照（Halo 公开接口原样返回）
  NOTES.md        设计笔记与技术决策
halo/           上线版本（放进 Halo 主题即可用）
  moments.html    Thymeleaf 模板（含 SEO 块）
  assets/css/moments-arc.css
  assets/js/moments-arc.js
demo/index.html 构建产物，可直接双击在浏览器打开看效果
screenshots/    截图
```

## 本地开发

```bash
cd src
python3 build.py            # 生成 ../demo/index.html
python3 -m http.server 8765 # 打开 http://127.0.0.1:8765/../demo/index.html
```

`build.py` 会做三件事：UTC → Asia/Shanghai 时区换算、正文 HTML 清洗（去 script/style/on* 内联样式）、把 `/upload/...` 相对图片补全为绝对地址。

## 装进 Halo 2.x 主题

1. 把 `halo/moments.html` 放到主题的 `templates/moments.html`
2. 把 `halo/assets/` 下的两个文件放到 `templates/assets/css/` 和 `templates/assets/js/`
3. 模板里的静态资源用 `?v=${theme.spec.version}` 引，改主题版本号即可清缓存
4. 控制台 **外观 → 主题 → 重新加载**（或调 reload API）

数据来自 Halo 的**公开**接口，无需鉴权：

```
/apis/api.moment.halo.run/v1alpha1/moments?page=0&size=50
```

> 注意：`/apis/moment.halo.run/...` 是 console 接口，匿名访问会 302 跳登录，别用错。

## URL 参数

| 参数 | 作用 |
|---|---|
| `?vol=0` | 强制关闭 WebGL 体积光 |
| `?vol=1` | 强制开启（移动端默认也是开的） |
| `?volhold=1` | 跳过 fps 自检并保持一帧，用于无 GPU 环境截图验收 |

## 实测数据（1440×900）

| 项 | 值 |
|---|---|
| 首屏可见切片 | 9 片（当前 + 左右各 4），全部在视口内 |
| 卡片缝隙 | ≈9px |
| 默认 / 聚焦帧率 | 60 / 61 fps |
| 聚焦正文对比度 | 12.1:1（WCAG AA 需 ≥4.5） |
| `backdrop-filter` 元素数 | 默认 0 / 聚焦 1 |
| 体积光锥内/锥外亮度比 | 4.4–5.0× |
| 拖动选中字符数 | 0（聚焦后正文仍可选中复制） |

## 兼容性

- 需要 `backdrop-filter`、CSS 3D `transform`、`PointerEvent`
- WebGL2 不可用或性能不足时自动降级到 Canvas 2D，不会白屏
- 已测试：Chromium 桌面 1440/1280、移动端 390/430

## License

MIT
