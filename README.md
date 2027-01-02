> **建议先安装 [GBY-Plugin Shelf 插件快捷栏](https://github.com/22646998/GBY-Plugin-Shelf/releases/latest)**，方便在 Sketch 画布右侧快速打开和切换已安装的插件。本插件也可单独使用。

# GBY-Rename It · 批量重命名

先看新旧名称，再一次改好整组图层。

**[下载 GBY-Rename It v0.1.6（ZIP）](https://github.com/22646998/GBY-Rename-It/releases/download/v0.1.6/GBY-Rename-It-0.1.6.zip)**　·　适用于 macOS 上的 Sketch

![GBY-Rename It v0.1.6 · 批量重命名面板与示例](preview.png)

**支持二次编辑。** 改名后仍可手动编辑图层名称，也可以重新选中图层，再次套用命名规则或进行查找替换。

## 安装

1. 下载上方的 ZIP 文件并解压。
2. 双击 `GBY-Rename It.sketchplugin`，在 Sketch 中确认安装。
3. 打开 Sketch 的「插件」菜单，选择「GBY-Rename It」中的「批量重命名侧栏」。

选择「插件 → GBY-Rename It → 关闭面板」可关闭这个插件的面板。双箭头可收起面板，其他插件和设计稿保持打开。

## 版本更新

从 v0.1.6 起，Sketch 会根据[版本信息](appcast.json)检查更新，并在有新版时提示安装。使用早期版本的用户，请先手动安装一次本页的 ZIP。

## 使用

1. 选择图层或画框，在侧栏中指定操作范围。
2. 用原名称、升序号等字段组合命名规则，也可切换到查找替换。
3. 检查预览中的新旧名称，然后应用。图中使用的规则是 `Icon/%N-%*`。

## 从源码构建

插件源码可二次编辑。修改后可自行重新打包。

[main.js](main.js) 负责与 Sketch 通信，[panel.html](panel.html) 是插件界面，[manifest.json](manifest.json) 定义菜单和命令。

下载完整仓库后，在仓库目录下运行以下命令。构建脚本只使用 Python 3 标准库。

```sh
python3 build.py
```

生成的安装包位于 `dist/GBY-Rename-It-0.1.6.zip`。

构建时还会生成 dist/appcast.json。发布新版时，先将 ZIP 上传到对应的 GitHub Release，再用构建生成的 JSON 更新仓库根目录的 appcast.json。如果在自己的仓库发布，请同时修改 manifest.json 中的 homepage 和 appcast 地址。
