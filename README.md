# GBY-Rename It · 批量重命名

先看新旧名称，再一次改好整组图层。

**[下载 GBY-Rename It v0.1.4（ZIP）](https://github.com/22646998/GBY-Rename-It/releases/download/v0.1.4/GBY-Rename-It-0.1.4.zip)**　·　适用于 macOS 上的 Sketch

![GBY-Rename It v0.1.4 的批量重命名面板与示例](preview.png)

**支持二次编辑。** 改名后仍可手动编辑图层名称，也可以重新选中图层，再次套用命名规则或进行查找替换。

## 安装

1. 下载上方的 ZIP 文件并解压。
2. 双击 `GBY-Rename It.sketchplugin`，在 Sketch 中确认安装。
3. 打开 Sketch 的「插件」菜单，选择「GBY-Rename It」中的「批量重命名侧栏」。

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

生成的安装包位于 `dist/GBY-Rename-It-0.1.4.zip`。
