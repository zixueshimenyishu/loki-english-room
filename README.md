# Loki 英语精听练习室

[原作者网页版 · 国内](https://hiloki.cn/english/) · [海外](https://hiloki.ai/english/) · [下载本仓库源码 ZIP](https://github.com/zixueshimenyishu/loki-english-room/archive/refs/heads/main.zip)

参考尚雯婕分享的语言学习方法制作的独立练习工具。先盲听，听不清的一串词留一个空，交卷后再对照。练完可以复听、复习错句和默写。

## 练习室实机截图

网页版提供 30 篇现成课程。下载源码后，可以导入自己的录音和原文，使用同一套听写和核对功能。

![网页版首页，可测听力生成计划，也可直接选课](docs/screenshots/home.png)

| 按难度和兴趣选课（网页版） | 先听写，没听清的地方留空 | 交卷后对照原文，重听错句 |
| :--- | :--- | :--- |
| ![选课](docs/screenshots/courses.png) | ![盲听听写](docs/screenshots/press-write.png) | ![核对原文](docs/screenshots/press-check.png) |

## 在电脑上用自己的材料练

解压后在仓库根目录运行 `python3 -m http.server 8000 --bind 127.0.0.1`，打开 http://127.0.0.1:8000/ 。选择一段有权使用的英文音频或视频（100 MB 以内）。字幕与原文留空时，网页会自动生成带时间戳的字幕，并按短句分段。也可继续上传 SRT/VTT 或粘贴短原文。保存后点课程名开始，可下载生成的 SRT。视频使用原有播放、分段、循环、变速、听写、核对和复听流程。素材和记录保存在当前浏览器，清理数据前请备份。

### 自动字幕与时长统计

- 自动转写采用 Transformers.js（3.8.1）及 Whisper tiny.en，首次使用需联网从 CDN 和 Hugging Face 下载识别模型；后续推理在浏览器本地运行，无需 API Key，媒体不上传。机器字幕可能出错，请自行复听核对。
- 自动识别支持 60 分钟以内的英文素材。分批识别并保留原文件时间戳，全部批次处理完成才保存课程。建议使用 MP3、WAV 或 H.264/AAC MP4；部分视频格式需按原速提取音轨，处理时保持页面打开。设备或网络受限时可继续导入 SRT/VTT。
- 导入页显示今日、最近 7 天与累计有效学习时长，练习页实时更新。仅统计有焦点且在前台的练习页中播放或最近 60 秒内有操作的时间；不会把后台闲置时间计入。数据保存在同一浏览器的本地存储。
- 核对原文后展开讲解区，可点击「复制问题并打开 ChatGPT」，复制当前英文、个人听写稿、疑难词及逐句讲解要求，在现有 ChatGPT 账号中粘贴并发送。无需 API Key；未点击和发送前不会自动提交学习材料。

也可将包含 SKILL.md 的整个文件夹作为本地 Skill 导入支持的客户端，告诉它「打开 Loki 英语精听练习室，我想拿自己的录音练听写」。

### 逐句精听与口语教练

从个人素材库点击「精听 + 口语练习」进入教练页：逐句听写、错词核对、录音或上传跟读、共享时间轴波形、学习笔记和进度续练。波形用于观察节奏，不是发音评分；ChatGPT 讲解需复制请求后自行发送。数据仅保存在当前浏览器。

### 逐句精读

从教练页选择「直接精读」或提交听写后进入模块。按相邻字幕标点尝试拼接被截断的句子，标记精读文本的生词、独立尝试中文句意，再复制精读请求并打开 ChatGPT；把 ChatGPT 返回的 JSON 导入后，显示中文参考翻译（默认隐藏）、意群、语法、词汇、固定搭配与可迁移句型。讲解、个人理解和自评随句保存，也会包含在本课记录导出中。没有接入收费 API，讲解须手动导入；机器字幕和生成讲解均可能出错。

### 站内 AI 一键讲解（DeepSeek，可选）
 
在精读页填写自己的 DeepSeek API Key（仅保存在当前页面会话），阅读数据传输和按量收费说明并勾选同意，点击「AI 一键讲解」。也可以在私有 Sites 的服务端 Secrets 中配置 `DEEPSEEK_API_KEY`。只发送当前句、标记的词以及自己尝试的句意，不发送音频。已生成的讲解保存在本地，重复查看不调用 API。没有密钥或希望免费练习时，原有复制/粘贴方式仍可用。取消等待不保证已发出的 API 请求免费。

公共 GitHub 源码可通过 `node worker/build.mjs` 构建 Worker；部署需使用具有可信身份头的私有站点托管环境。运行 `node worker/handler-test.mjs` 进行离线模拟接口测试（不请求真实 DeepSeek、不产生费用）。

## 开发说明

这里公开的是 2.3.3 练习程序和 Skill 源码，不附第三方音频、图片和整课文稿。想用 30 篇现成课程请打开上面的网页版。

- 自带材料入口在 formal/library.html，导入逻辑在 formal/private.js，练习页在 formal/index.html。
- formal/check.js 处理缩写、留空与比对，formal/recall.js 负责复习与默写。运行 `node test.cjs` 与 `node coach-unit-test.cjs`、`node reading-unit-test.cjs` 测试；浏览器验收可运行 `node speaking-coach-browser-test.cjs`（需 Playwright 和 Chromium）。
- formal/library-full.html、full-version.md、开始使用.md、studio、scripts 和 regression.cjs 保留完整版实现与开发资料。内置课排课、建库和全量回归需要另备课程库，空目录不能直接运行这些功能。

作者 [赛博小熊猫 Loki](https://hiloki.cn/)

## 开源许可

本仓库的原创代码和文档采用 [MIT 许可证](LICENSE)。第三方课程音频、图片及文稿不在授权范围内。

