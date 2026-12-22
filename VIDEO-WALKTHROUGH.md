# 视频讲解提纲（目标 15–16 分钟）

对应 Canvas：**Video walkthrough of tests and code**。视频要求先讲测试，再切到实现这些测试的应用代码。请用自己的话讲，重点是“测试验证了什么、代码为什么这样写”。

## 录制前准备

- 在 VS Code 打开项目根目录，确认 `npm run tests` 显示 `123 passed`。
- 关闭无关窗口、聊天通知、浏览器隐私标签和密钥信息。
- 字号放大到录制时能清楚看到（VS Code：`Ctrl` + `=`）。
- 先打开 `test/shoppingCart.test.js`；需要时用 `Ctrl+P` 快速切换文件。
- 不用录环境安装、克隆仓库、`npm install` 等准备步骤；直接从项目介绍开始。
- 语速自然，适当停顿和移动光标；不要逐字念稿。

## 时间分配总览

| 时间 | 内容 | 主要文件 |
| --- | --- | --- |
| 0:00–0:50 | 开场与项目目标 | 项目目录 / `README.md` |
| 0:50–5:20 | 领域层最重要的测试 | `test/shoppingCart.test.js` |
| 5:20–6:50 | CLI 端到端测试 | `test/cli.test.js` |
| 6:50–9:50 | `addToCart` 与库存预留 | `src/shoppingCart.js` |
| 9:50–12:00 | 总价与结账 | `src/shoppingCart.js` |
| 12:00–13:50 | readline CLI 与错误处理 | `src/cli.js`、`src/format.js` |
| 13:50–15:30 | 设计取舍、假设与总结 | `README.md` / 终端 |

如果讲解接近 20 分钟，在最后加一个 1–2 分钟的终端现场演示；如果接近 10 分钟下限，把同类边界测试合并成一组讲。

---

## 0:00–0:50 开场

**屏幕：** VS Code 项目根目录，展示文件树。然后运行 `npm run tests` 让 123 passed 出现在终端，再切回测试文件。

**英文表达要点：**

- “This is my BTH012 Assignment 1 command-line shopping cart.”
- “It is a Node.js application using the built-in `readline` module for input and Vitest for tests.”
- “The application lists products, lets the user add product IDs and quantities, calculates the total, and checks out by reducing stock.”
- “I will first explain the most important tests, then show the application code that implements them.”

**中文提示：** 用 20 秒说明三个最重要的需求：商品目录与库存、购物车与总价、结算时扣库存并结束；然后马上进入测试。

---

## 0:50–5:20 `test/shoppingCart.test.js`：先讲最重要的测试

**屏幕：** 打开 `test/shoppingCart.test.js`。用测试名和 `it(...)` 定位，不需要逐行读完整文件。

### 1) 添加商品和购物车行的结构

**定位：** `adds a product as an object with exactly productId, quantity and totalPrice`

**讲什么：**

- 调用 `cart.addToCart('1', 2)`。
- 断言 `cart.cart` 等于 `[{ productId: '1', quantity: 2, totalPrice: 17 }]`。
- 强调购物车行只包含作业要求的三个属性；`8.50 × 2 = 17.00`。
- 返回的是购物车行的副本，调用者不能通过返回值篡改内部状态（相关测试：`does not let a caller mutate cart state through the returned line copy`）。

### 2) 重复添加会合并，库存是“预留”而不是添加时扣除

**定位：** `merges repeated additions of one product into one cart line`；`rejects a later request that exceeds stock remaining after earlier reservations`

**讲什么：**

- 第一次加 2 个，再加 1 个，最终只有一行，`quantity` 是 3，`totalPrice` 重新计算为 25.50。
- 为什么合并：避免同一商品出现多行，购物车和收据更简单。
- 关键细节：`cart.products[0].quantityAvailable` 在 checkout 前仍然是 10；但 `getAvailableQuantity('1')` 变成 7。
- 再加 8 个会失败，因为购物车里已经有 3 个，只剩 7 个可加。错误码是 `INSUFFICIENT_STOCK`，购物车内容不变。
- 这解释了“预留”设计：不提前改库存，但防止把超过库存的数量放进购物车。

### 3) 错误与边界

**定位（可快速切换/合并讲）：**

- `rejects a product that does not exist`：错误码 `PRODUCT_NOT_FOUND`，状态完全不变。
- `rejects sold-out products`：库存为 0 时只能报“only 0 available”。
- `allows a request for exactly all remaining stock`：恰好等于剩余库存是合法的，边界是 `>` 才拒绝。
- `rejects invalid product id ...` / `rejects invalid quantity ...`：空 ID、`NaN`、小数、负数、字符串数量等都会被 `CartError` 拒绝。
- `handles a two-decimal price multiplied by several units without float drift`：`19.99 × 3 = 59.97`。

**为什么这样测：** 不只验证 happy path，还验证用户可能输入的错误和边界值；错误必须不修改状态。

### 4) 总价计算

**定位：** `uses integer cents so 0.10 + 0.20 produces exactly 0.30`；`sums line totals across different products and quantities`

**讲什么：**

- 如果直接用浮点数，`0.10 + 0.20` 会出现 `0.30000000000000004`。
- 代码把价格转换成整数分（`Math.round(price * 100)`），相加后再除以 100，所以结果是精确的 `0.3`。
- 多个商品的总价测试验证 `17.00 + 18.75 + 0.10 = 35.85`。

### 5) 结账：空购物车、正常结账、原子性

**定位：**

- `rejects an empty cart without changing stock or cart state`
- `returns a receipt, decreases each product quantityAvailable and clears the cart`
- `is atomic: a stock shortage found during checkout changes no stock or cart lines`

**讲什么：**

- 空购物车 checkout 抛 `EMPTY_CART`，库存和购物车都不变。
- 正常结账返回 receipt：包含每个商品的 `productId`、`name`、`quantity`、`unitPrice`、`totalPrice`，还有 `totalItems` 和 `totalPrice`。
- 每个商品的 `quantityAvailable` 按购买数量减少，购物车被清空。
- 原子性测试先加 Coffee 和 Tea，再把 Tea 库存改成不足；checkout 失败后，Coffee 的库存也没有被扣。因为实现先校验整张购物车，全部通过后才修改库存。
- 最后 `returns receipt snapshots...` 说明收据是快照，修改收据不会改到库存。

---

## 5:20–6:50 `test/cli.test.js`：端到端测试

**屏幕：** 打开 `test/cli.test.js`。

**讲什么：**

- `runWithInput` 使用 `PassThrough` 作为输入/输出流，并调用 `runCli({ input, output, products })`；不需要真的启动子进程，所以测试快且稳定。
- `adds several products, displays totals after each add and prints a receipt on checkout`：模拟输入 `1, 2, 2, 2, 3, 1, checkout`，验证每次添加后的 `Cart total`、最后的收据和总价 `$32.49`。
- `reports a product that does not exist and returns to product selection`：输入 999 后打印错误，再输入合法商品仍可继续，证明循环没有退出。
- `rejects invalid quantities and returns to product selection each time`：`abc`、`0`、`1.5`、`-2` 都被拒绝，之后 `2` 成功。
- `rejects checkout of an empty cart, keeps looping and allows shopping afterwards`：空购物车 checkout 报错后仍能继续购买并成功结账。
- `quits without a receipt or stock changes` 和 EOF 测试：`quit` 或输入流结束都干净退出，库存不变。
- `parseQuantity` 测试：只接受正的安全整数。

**为什么重要：** 单元测试证明购物车逻辑正确，CLI 测试证明用户实际输入命令、错误提示、循环和退出流程也正确。

---

## 6:50–9:50 `src/shoppingCart.js`：`addToCart` 与库存预留

**屏幕：** 打开 `src/shoppingCart.js`，定位 `normalizeProductId`、`normalizeProduct`、constructor 和 `addToCart`。

**讲什么：**

- 模块只导出 `ShoppingCart` 和 `CartError`。`CartError` 带有 `code`，测试和 CLI 不依赖解析错误文本。
- constructor 验证商品数组并**复制**每个商品对象，因此 checkout 只修改当前购物车实例的库存，不会污染调用者或默认商品数组。
- `normalizeProductId` 接受非空字符串或有限数字，并 trim；空 ID 等抛出 `INVALID_PRODUCT_ID`。
- `normalizeProduct` 检查 name/description/price/quantityAvailable，并把价格规范化为分；拒绝负数、超过两位小数、非整数库存等。
- `addToCart(productId, quantity)` 的顺序：
  1. 规范化并验证 ID 和数量（必须是正的安全整数）。
  2. 找到商品；找不到抛 `PRODUCT_NOT_FOUND`。
  3. 找到已有 cart line，`reserved` 是已预留数量，`available = quantityAvailable - reserved`。
  4. 如果 `quantity > available`，抛 `INSUFFICIENT_STOCK`，不修改购物车。
  5. 用 `unitCents * newQuantity` 计算新的 `totalPrice`；若已有行则更新数量和总价，否则 push 新行。
- 强调 `line` 只有 `productId`、`quantity`、`totalPrice` 三个属性，符合作业要求。
- `getAvailableQuantity` 用于显示剩余可加数量，返回库存减去购物车预留量。

**可对应测试：** 这一部分直接解释前面讲过的添加、合并、超库存、未知商品、边界与副本测试。

---

## 9:50–12:00 `src/shoppingCart.js`：`calculateTotal` 与 `checkout`

**屏幕：** 定位 `calculateTotal` 和 `checkout`。

**讲什么：**

- `calculateTotal`：空购物车返回 0；遍历 cart，用整数分累加 `unitCents * quantity`，最后 `fromCents(totalCents)` 返回货币单位；检查安全整数防止异常大的订单。
- `checkout` 分两阶段：
  1. **只读校验与计算**：空购物车抛 `EMPTY_CART`；对每行确认仍有足够库存；计算每行金额和收据；任何问题直接抛错，不修改库存。
  2. **提交变更**：全部校验通过后，才按行减少 `quantityAvailable`，清空 `cart`，返回 receipt。
- 说明收据里的 `name`、`unitPrice`、`line total` 是 checkout 时的快照；购物车清空后不能再次 checkout。
- 再次联系测试：`rejects an empty cart...`、`returns a receipt...`、`is atomic...`、`makes the purchased quantity unavailable for a later shopping session`。

**问题解决点：** 这是 rubric 中“problem solving explanation”的重点：整数分避免浮点误差、先校验后修改保证原子性、库存预留防止超卖。

---

## 12:00–13:50 `src/cli.js`：readline、错误处理与循环

**屏幕：** 打开 `src/cli.js`，定位 `createPrompter`、`parseQuantity`、`runCli`。

**讲什么：**

- `createPrompter` 使用 `node:readline` 的 `createInterface` 和 `line` 事件。
- 为什么不用直接 `rl.question` 串行等待：测试或管道输入可能一次到达多行；如果把答案排队，`ask` 可以先取队列，否则等待下一行。这样 `printf '1\n2\ncheckout\n' | npm start` 也能工作。
- 输入流关闭时，未完成的问题会用 `InputClosedError` 拒绝，`runCli` 捕获后打印 goodbye，不会永远挂起。
- `parseQuantity` 用 `/^\d+$/` 加 `Number.isSafeInteger`，只接受正的安全整数。
- `runCli` 的循环：
  - 显示商品表（Available 来自 `getAvailableQuantity`）；
  - 读取商品 ID，处理 `quit`、`checkout`、空输入和未知商品；
  - 已知商品才询问数量；
  - 捕获 `CartError`，打印 `Error: ...` 并继续循环；
  - 成功 checkout 打印收据并返回 receipt，结束循环；
  - `finally` 关闭 readline。
- `src/index.js` 用 main guard 保证 import 时不会自动启动 CLI；`src/format.js` 只负责显示，不参与金额计算。

**对应测试：** `test/cli.test.js` 中的错误后继续、EOF、管道多行、退出等测试。

---

## 13:50–15:30 设计取舍、假设与总结

**屏幕：** 可打开 `README.md` 的 Assumptions 部分，或回到文件树/终端。

**讲什么：**

- 分层：`products.js`（数据）、`shoppingCart.js`（领域逻辑）、`format.js`（显示）、`cli.js`（交互）、`index.js`（入口）。这样领域逻辑可以独立单元测试。
- 主要假设：价格使用两位小数、显示 `$`；同一商品重复添加合并；库存只在成功 checkout 时减少；空购物车 checkout 报错并继续；成功 checkout 清空购物车并结束；零价格商品允许；数据只存在内存中。
- 简单性：运行时零第三方依赖，只用 Node 内置模块；开发依赖全部来自模板；没有数据库、没有过度抽象。
- 错误处理：领域层用 `CartError.code` 区分 `INVALID_PRODUCT_ID`、`INVALID_QUANTITY`、`PRODUCT_NOT_FOUND`、`INSUFFICIENT_STOCK`、`EMPTY_CART` 等；CLI 捕获并给用户友好提示，然后回到选择，不崩溃。
- 测试：4 个文件、123 项测试：领域单测、格式化单测、CLI 端到端、入口导出；ESLint 通过。
- 已知范围限制：没有持久化、删除购物车行、退货/退款等功能，因为作业没有要求；如果有更多时间可以扩展。
- 结尾：“Thank you for watching.”

---

## 需要更接近 20 分钟时：可加的 2–3 分钟内容

- **现场演示 CLI（约 1.5–2 分钟）：** 运行 `npm run start`，依次输入 `1`、`2`、`999`、`1`、`99`、`1`、`3`、`checkout`，指出错误后仍循环、总价变化和最终收据。
- **快速走一遍格式化测试（约 45 秒）：** `test/format.test.js` 验证价格固定两位小数、表格 Available 动态显示、购物车和收据的文本。
- **入口测试（约 20 秒）：** `test/index.test.js` 验证导入 `src/index.js` 不会意外启动 CLI，并且公共导出可用。

## 录制后的自检

- [ ] 时长 10–20 分钟（建议 15–16 分钟）
- [ ] 开头说明了项目是什么
- [ ] 先讲了测试，再切到实现代码
- [ ] 至少详细讲了：添加、未知商品、超库存、空 checkout、正常 checkout 扣库存、总价计算
- [ ] 解释了关键“为什么”：整数分、预留库存、先校验后扣库存、readline 队列
- [ ] 没有读到密码/token/隐私信息
- [ ] 画面能看清测试名和代码
