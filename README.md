# DeskPals 桌伴

![DeskPals：奶牛猫坐在键盘前打字，仓鼠、柴犬、橘猫和小女孩坐在桌上陪着](docs/images/scene.png)

DeskPals 是一个开源的键鼠同步桌宠，住在你的 macOS 或 Windows 桌面右下角。你敲键盘，坐在键盘前的那位就跟着伸爪敲；你动鼠标，它就侧过身去握鼠标。桌上还能再坐 4 个陪伴角色，它们的眼睛会跟着你的鼠标转，你打字快了它们会跟着蹦。

角色不止是猫：内置 8 种猫、4 种狗、仓鼠、老鼠、兔子，还有一家四口。你可以照着自己的老婆、孩子、宠物新建角色。上传一张照片当头（大头贴），或者用 AI 画一整套动作图。

## 功能

- **键鼠同步**：左手的键用左爪，右手的键用右爪，空格两只爪轮流按。按到的键会在键盘上亮起，键名从上方飘出。
- **一桌人**：1 个打字角色 + 最多 4 个陪伴角色，在设置里勾选谁出场。
- **自己做角色**：选物种，调毛色、花纹、眼睛、发型、衣服，或上传照片当头。
- **各有性格**：每个角色最多两种性格，决定它平时干什么。贪吃的趁你不注意偷吃零食，被别人盯上就赶紧藏到身后、闭眼吹口哨装没事；贪睡的你一停手就蜷起来睡；懒的整天趴着揣手、眼睛半睁；还有好奇、调皮、高冷、黏人、胆小（见下面的「性格」）。
- **会互动**：点一下角色会冒爱心（高冷的会「哼」一声扭过头去）；按住可以拖到任何地方；你离开一会儿大家都会睡着，回来时会醒过来看你。
- **隐私模式**：共享屏幕、直播时打开，不显示键名，按键位置随机。
- **分享角色**：每个角色可以导出成一个 `.deskpal.json` 文件，发给别人导入就能用。

![所有内置角色](docs/images/gallery.png)

## 性格

| 性格 | 平时会干什么 |
|---|---|
| 懒洋洋 | 眼睛半睁，常趴着揣手，动作慢吞吞，很快就打盹 |
| 贪睡 | 你一停手就蜷起来睡，被摸醒会迷迷糊糊冒个「？」 |
| 贪吃 | 偷吃零食（猫吃小鱼干、狗啃骨头、仓鼠把瓜子塞满腮帮子）；看见别人吃会流口水 |
| 好奇 | 东张西望、歪头，谁有动静就盯着谁 |
| 调皮 | 扑你的鼠标，你打字快了跟着蹦 |
| 高冷 | 爱舔毛洗脸，被摸有一半时候「哼」一声扭头 |
| 黏人 | 老盯着你慢慢眨眼，一摸就冒爱心 |
| 胆小 | 你打字太猛会吓一跳，缩一会儿才敢抬头 |

偷吃的一整套：左看右看 → 从身后摸出零食 → 嚼嚼嚼 → 抬头发现有人盯着 → 赶紧塞到身后 → 闭眼吹口哨装没事。旁边醒着的会扭头盯着看，零食一藏起来就冒「？」；睡着的看不见。在设置里新建或修改角色时可以自己挑性格。

![偷吃和各种日常动作](docs/images/acts.png)

## 下载安装

到本仓库的 **Releases** 页面，在最新版本的 Assets 里按电脑选择：

| 电脑 | 下载文件 | 安装 |
| --- | --- | --- |
| Apple 芯片 Mac（M1/M2/M3/M4…） | `DeskPals-版本号-macOS-arm64.dmg` | 打开后把 DeskPals 拖进「应用程序」 |
| Intel 芯片 Mac | `DeskPals-版本号-macOS-x64.dmg` | 同上 |
| Windows 10 / 11 | `DeskPals-版本号-Windows-x64-setup.exe` | 双击，自动装好并启动 |

**第一次打开时**：安装包没有花钱买苹果和微软的签名证书，系统会拦一下。

- **macOS**：如果提示“无法验证开发者”，打开「系统设置 → 隐私与安全性」，在下方点「仍要打开」。
- **Windows**：如果出现蓝色的 SmartScreen 提示，点「更多信息 → 仍要运行」。

**让角色跟着你动（仅 macOS）**：在「系统设置 → 隐私与安全性 → 辅助功能」里打开 DeskPals。打开后不用重启，几秒内就会动起来。没开的时候，猫头上会冒一个气泡，点它会直接跳到这个设置页。从 0.3.2 起，以后升级都不用重新授权；从更早的版本升级上来时要再开一次：如果开关看着是开的、角色却不动，点一下那个气泡，旧的开关会被清掉，再把新出现的打开就行。

**怎么用**：右键角色，或点菜单栏（Windows 是右下角托盘）里的猫头图标，打开菜单和设置。双击角色也能打开设置。

## 把家人和宠物加进来

打开「设置 → 新建角色」，有三种做法，从简单到精细：

1. **调参数**：选物种（猫、狗、仓鼠、老鼠、兔子、人），调颜色、花纹、发型、衣服和配饰。一分钟搞定。
2. **大头贴**：在「用照片当头」里选一张正脸照片，拖动、缩放把脸放进圆圈，配一个卡通身体。家人的照片可以先用 AI 转成 Q 版头像再放进来，会更可爱。
3. **图片角色包**：用 AI 画一整套透明背景的动作图（待机、左爪按键、右爪按键、握鼠标）。只放一张「待机」图也能用。

每种做法的详细步骤和 AI 提示词模板，见 [角色制作指南](docs/角色制作指南.md)。

照片和自定义角色只保存在你自己电脑的设置文件里，不会上传。

## 隐私

键鼠事件只在本机驱动动画。DeskPals 不保存按键记录，不读取剪贴板和输入法里的文字，也不联网上传任何东西。整个程序的源码都在这个仓库里，可以自己检查：键鼠监听在 [`src-tauri/src/input_macos.rs`](src-tauri/src/input_macos.rs) 和 [`src-tauri/src/input_windows.rs`](src-tauri/src/input_windows.rs)，只读不拦，只看“按了哪个键、点了哪个鼠标键”。

macOS 在密码框里输入时，系统会屏蔽所有键盘监听，所以 DeskPals 收不到密码。

## 开发

DeskPals 用 [Tauri](https://tauri.app) 做外壳：画面是网页（SVG + JS），主程序用 Rust 写，直接用系统自带的网页引擎，所以安装包很小。

需要 Node.js 18 或更新的版本，和 [Rust](https://www.rust-lang.org/zh-CN/tools/install)（`rustup` 或 `brew install rust` 都行）。Windows 上还要装 Visual Studio 的「C++ 生成工具」。

```bash
npm install        # 安装依赖
npm start          # 运行开发版（第一次要编译几分钟）
npm run dist:mac   # 在本机打包 Mac 安装包，输出在 src-tauri/target/release/bundle/dmg/
npm run dist:win   # 打包 Windows 安装包（在 Windows 上运行）
```

开发时用 Electron 把页面渲染成图片，检查角色画得对不对（Electron 只在这里用，不进安装包）：

```bash
npm run gallery    # 所有内置角色 → docs/images/gallery.png
npm run scene      # 演示场景 → docs/images/scene.png
npm run acts       # 性格和动作（偷吃、围观、睡觉、舔爪……）→ docs/images/acts.png
npm run icons      # 重新生成应用图标和菜单栏图标
```

国内网络装依赖慢的话：

```bash
ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/ npm install --registry=https://registry.npmmirror.com
```

### 代码结构

```
src-tauri/                主程序（Rust）
├── src/main.rs           桌宠窗口、菜单栏图标和菜单、设置窗口、鼠标位置
├── src/input_macos.rs    macOS 全局键鼠监听（只读的 CGEventTap，需要辅助功能权限）
├── src/input_windows.rs  Windows 全局键鼠监听（低级键盘/鼠标钩子）
├── src/keys.rs           按键码 → 键名，左爪还是右爪
├── src/config.rs         设置读写
└── tauri.conf.json       打包设置
src/
├── renderer/
│   ├── lib/bridge.js     页面能调用的接口（window.deskpals）
│   ├── lib/draw.js       角色绘制：所有物种的头、身体、尾巴，和按「姿势」动起来的骨架
│   ├── lib/behavior.js   性格和行为：每个角色自己决定发呆、睡觉、偷吃、围观……
│   ├── lib/fx.js         头顶的小表情（! ? ♪ ❤ z）、汗滴、口水、饼干渣
│   ├── lib/keyboard.js   键盘、鼠标、桌子
│   ├── lib/presets.js    内置角色（加新品种改这里）
│   ├── scene/            桌宠画面
│   └── settings/         设置窗口
└── shared/               键位表、尺寸（改了的话，src-tauri/src/keys.rs 和 main.rs 里对应的常量也要改）
tools/snapshot.js         开发用：把页面渲染成 PNG
```

### 加一个新的内置品种

在 [`src/renderer/lib/presets.js`](src/renderer/lib/presets.js) 的 `DP.PRESETS` 里加一行，例如：

```js
{ id: 'cat-ragdoll', name: '布偶猫', species: 'cat', pattern: 'points', fur: '#f7f1e8', patternColor: '#8a6a55', belly: '#ffffff', eye: '#5aa2ea' },
```

然后运行 `npm run gallery` 看效果。想要全新的物种（比如鹦鹉、乌龟），在 `draw.js` 里加一个头部函数并登记到 `HEAD` 里。欢迎提交 Pull Request。

## 发布新版本

1. 改 `package.json` 和 `src-tauri/Cargo.toml` 里的 `version`，比如 `0.3.0`。
2. 提交后打标签并推送：

   ```bash
   git tag v0.3.0
   git push origin main --tags
   ```

3. GitHub Actions 会自动打包 Mac（Apple 芯片和 Intel）和 Windows 安装包，十几分钟后出现在 Releases 页面。

## 灵感与许可

键鼠同步桌宠这种玩法，受 Bongo Cat、Clack Clack 等作品启发。DeskPals 的所有角色、画面和代码都是独立原创的。

以 [MIT 许可证](LICENSE) 开源。
