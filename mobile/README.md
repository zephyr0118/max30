# Max30 安卓打卡 App

基于 Expo + React Native 的安卓 MVP，实现了需求文档里的核心链路：

- 内置 `Max30` 八周计划模板
- CSV / JSON 导入计划
- 首页今日训练卡、上次进度、连续打卡
- 训练页完成 / 跳过 / 改期
- 计划页编辑、从任意一天重新开始、插入恢复日
- 统计页完成率、课程次数、体重趋势
- 记录页体重 / 腰围 / 体脂 / 照片
- 设置页提醒、主题、备份导出恢复

## 运行方式

1. 进入工程目录

```powershell
cd D:\VSCode-Project\max30\mobile
```

2. 安装依赖

```powershell
npm install
```

3. 启动 Expo

```powershell
npm start
```

4. 安卓真机调试

- 手机打开开发者选项和 USB 调试
- 用数据线连接电脑
- 确认 `adb devices` 能看到设备
- 执行：

```powershell
$env:Path = "D:\各种类文件\chrome文件\platform-tools;$env:Path"
npm run android
```

如果暂时没有完整 Android SDK，也可以先安装 `Expo Go`，然后在终端启动后扫码运行。

## 当前环境说明

- 本机 `adb` 已可用：`D:\各种类文件\chrome文件\platform-tools\adb.exe`
- 目前只具备 `platform-tools`
- 如果后续要在本机直接构建原生 APK，还需要补齐完整 Android SDK：
  - `cmdline-tools`
  - `platforms`
  - `build-tools`

## 常用命令

```powershell
npm run typecheck
npm start
npm run android
```

## CSV 导入格式

表头示例：

```csv
dayIndex,phase,title,type,duration,isRest,note,videoUrl
1,1,Cardio Challenge,cardio,30,false,挑战有氧,
2,1,Tabata Power,power,30,false,塔巴塔爆发力,
```

`type` 支持：

- `cardio`
- `power`
- `strength`
- `sweat`
- `fight`
- `recovery`
- `rest`
- `challenge`

手动建计划使用 `|` 作为分隔符，格式见 [examples/sample-plan.csv](/D:/VSCode-Project/max30/mobile/examples/sample-plan.csv) 对应字段。

## 备注

- 当前代码已经通过 `npm run typecheck`
- Expo 55 对 Node 版本要求略高于当前本机版本，若启动时提示版本过低，建议升级到 `Node 20.19.4+`
