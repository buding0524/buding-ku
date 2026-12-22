# Part B 提交清单（Project code + video walkthrough）

这份清单对应 Canvas 上 **Assignment 1: Part B Submission project code & video walkthrough** 的要求。

## 1. 提交前必须完成的两件事

1. 把项目代码推送到一个**公开的 GitHub 仓库**。
2. 录制 **10–20 分钟**的英文/课程允许语言讲解视频，上传到 Canvas Studio，并在提交时附上 GitHub 仓库 URL。

> 视频必须由你本人讲解。仓库里的 `VIDEO-WALKTHROUGH.md` 只是讲解提纲，不要照着逐字朗读。

## 2. 当前项目的完成情况

| 要求 | 状态 / 文件 |
| --- | --- |
| `npm install` 可安装依赖 | 已完成，依赖来自模板 |
| `npm run tests` 可运行全部测试 | 已在 `package.json` 添加该脚本，运行 123 项测试 |
| `npm run start` 可启动程序 | 已完成，入口为 `src/index.js` |
| Dockerfile 使用自己的 GitHub URL 克隆代码 | 已完成：`https://github.com/buding0524/buding-ku.git` |
| Docker 镜像可启动交互式 CLI | Dockerfile 已准备，当前环境没有 Docker，无法在这里实际构建 |
| 公开 GitHub 仓库 | 已创建且为 public；目前还是空仓库，需要把本地代码 push 到 `main` |
| 10–20 分钟视频 | 需要你本人录制并上传到 Canvas Studio |

## 3. 确认 Dockerfile 中的仓库地址

`Dockerfile` 已配置为克隆你的公开仓库：

```dockerfile
RUN git clone https://github.com/buding0524/buding-ku.git .
```

该仓库已确认是 public，默认分支是 `main`。如果以后修改仓库名，需要同步修改这一行并重新 commit、push。

## 4. 推送到 GitHub（在安装了 Git 的电脑上执行）

你的公开仓库 `buding0524/buding-ku` 已经创建好，但当前还是空的。请在安装了 Git 的电脑上，进入本项目的根目录执行：

```bash
git init
git add .
git commit -m "Complete BTH012 assignment 1"
git branch -M main
git remote add origin https://github.com/buding0524/buding-ku.git
git push -u origin main
```

如果已经配置过 `origin`，把 `git remote add origin ...` 改成：

```bash
git remote set-url origin https://github.com/buding0524/buding-ku.git
```

确认 `.gitignore` 已排除 `node_modules/`、缓存和日志；不要把 `node_modules` 提交进仓库。不要提交 GitHub token、密码或其他密钥。

## 5. 本地验证

在项目根目录依次运行：

```bash
npm install
npm run tests
npm run lint
npm run start
```

启动后至少手动验证一次：

- 输入 `1`、数量 `2`，应看到购物车行和 `$17.00` 总计；
- 输入 `999`，应提示商品不存在并回到商品选择；
- 输入 `1`、数量 `99`，应提示库存不足并回到商品选择；
- 输入 `checkout`，应显示收据并结束；
- 再次启动后输入 `quit`，应直接退出。

## 6. Docker 验证（在安装了 Docker 的电脑上执行）

替换好 Dockerfile 里的仓库 URL 并 push 之后，在项目根目录运行：

```bash
docker build --no-cache -t assignment1 .
docker run --rm -it assignment1
```

预期会看到商品列表和 `Product ID (or "checkout"/"quit"):` 提示。尝试输入 `1`、`2`、`checkout`，确认镜像内运行的是你 GitHub 上的代码。

说明：

- Dockerfile 使用 `public.ecr.aws/docker/library/node:24`（完整 Debian 版，自带 `git`），与模板的 Node 镜像用法一致。
- 运行时没有第三方依赖，所以镜像不需要 `npm install`；测试依赖只用于本地/CI 验证。
- 当前工作环境没有安装 Docker，因此这一步需要在你自己的电脑上确认。

## 7. 录制并提交视频

1. 在 VS Code 中打开项目，先运行 `npm run tests` 确认 123 项测试通过。
2. 按 `VIDEO-WALKTHROUGH.md` 的提纲录制 10–20 分钟视频，建议目标 **15–16 分钟**。
3. 把视频上传到 Canvas Studio（或课程要求的 Canvas 提交位置）。
4. 在 Canvas 提交页附上公开 GitHub 仓库 URL。

## 8. Rubric 对照

| 评分项 | 分值 | 本项目对应证据 / 视频中要讲的点 |
| --- | ---: | --- |
| Code Implementation – Correctness of Code | 20 | `ShoppingCart.addToCart` / `calculateTotal` / `checkout`；123 项测试全部通过 |
| Code Implementation – Code Readability and Structure | 10 | `products → shoppingCart → format → cli → index` 分层，小函数、JSDoc 注释、统一命名 |
| Code Implementation – Simplicity of Implementation | 10 | 运行时零第三方依赖；只用 Node 内置模块；每层只负责一件事 |
| Code Explanation and Walkthrough – Understanding of the code | 10 | 用一条数据流讲清楚：商品 ID + 数量 → 购物车行 → 总价 → 收据/库存 |
| Code Explanation and Walkthrough – Problem Solving Explanation | 10 | 整数分避免浮点误差；购物车预留库存；结账前先校验、后扣库存；readline 缓冲行 |
| Design Document – Clarity and Completeness | 10 | `README.md` 与 `Shopping-Cart-Documentation.pdf`：运行方式、结构、需求对应、假设 |
| Testing and Error Handling – Test Coverage | 15 | 4 个测试文件；正常流程、边界值、错误、CLI 交互与 EOF 全覆盖 |
| Testing and Error Handling – Error handling | 15 | `CartError` 错误码；非法 ID/数量/库存/空购物车；错误后回到商品选择，不崩溃 |

## 9. 最终提交清单

- [x] GitHub 仓库是 public（`https://github.com/buding0524/buding-ku`）
- [x] 仓库根目录的 `Dockerfile` 已指向自己的仓库
- [ ] 最新提交已 push
- [ ] `npm run tests` 全部通过（123 tests）
- [ ] `npm run start` 可交互运行
- [ ] Docker build/run 已在本地验证（如环境可用）
- [ ] 视频时长 10–20 分钟，画面清晰、能看清测试和代码
- [ ] 视频已上传 Canvas Studio
- [ ] Canvas 提交中附上 GitHub URL 和视频
