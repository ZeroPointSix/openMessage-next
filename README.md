# openMessage-next

openMessage P0 Core：可寻址、可归组、可双向转发的后端消息服务。复用 Fastify、TypeScript、依赖注入、CQRS 基础设施、Postgres.js、DBMate、OpenTelemetry 与 Pino。

## 产品语义

- Message 只有 `id / origin / destination / content / createdAt`，创建后不可编辑或删除。
- 每条 Message 原子地归属一个 Interaction；Interaction 仅是有序目录，没有等待、超时或关闭状态。
- 事务提交成功即接受。HTTP 投递只尝试一次；失败不回滚、不重试、不改变接受结果。
- destination 必须是已注册且启用的 Endpoint，但不探测是否在线。
- 重复提交产生不同 Message；不提供幂等或可靠队列语义。
- P1 CLI/MCP 在独立仓库 `ZeroPointSix/openmessage-cli-mcp-prototype` 中实现，Core 不包含 MCP、UI 或渠道 Adapter。

## 环境与启动

需要 Node.js 24+、pnpm 11+、PostgreSQL。CI 使用 PostgreSQL 18。

```bash
pnpm install --frozen-lockfile
pnpm create:env
# 编辑 .env：设置数据库地址、用户、密码和两个独立 API token。
docker compose up -d postgres
pnpm db:migrate
pnpm start
```

默认监听 `http://localhost:3000`。已有 `.env` 时不要再次运行 `create:env`。配置管理 token 为 `ENDPOINT_CONFIG_TOKEN`，消息 API token 为 `MESSAGE_API_TOKEN`；缺少对应 token 的接口返回 503。两个权限边界不可复用同一凭证。

完整容器启动：`docker compose up --build -d`。迁移成功后才启动 app；默认数据库和 app 端口仅发布到本机。生产公网访问需经批准的受控入口，不直接暴露数据库或 HTTP 服务。凭证通过环境注入，不提交 `.env`。

## HTTP 契约

| 接口 | 用途 | 凭证 |
| --- | --- | --- |
| `POST /v1/endpoints` | 注册 Endpoint | 配置管理 token |
| `GET /v1/endpoints/{endpointId}` | 读取 Endpoint | 配置管理 token |
| `PATCH /v1/endpoints/{endpointId}` | 热更新地址、enabled、adapter | 配置管理 token |
| `POST /v1/messages` | 持久化接受 Message | 消息 API token |
| `GET /v1/messages/{messageId}` | 读取五字段 Message | 消息 API token |
| `GET /v1/interactions/{interactionId}` | 读取有序 Message 引用 | 消息 API token |
| `GET /health` | 进程与数据库连通性；不可达时 503 | 无 |
| `GET /api-docs` | Swagger UI | 无 |
| `GET /api-docs/json` | OpenAPI 文档 | 无 |

注册请求使用 `{ "id": "endpoint-b", "egressAdapter": "http", "address": "http://localhost:4000/messages", "enabled": true }`；响应使用 `endpointId`。Endpoint 更新影响后续投递，无需重启。

提交示例：

```json
{
  "message": { "origin": "endpoint-a", "destination": "endpoint-b", "content": "hello" }
}
```

返回 `201 { "messageId": "...", "interactionId": "..." }`，仅表示已持久化。回复时增加同一 `interactionId`，交换 origin 和 destination。Interaction 返回 `{ "id": "...", "messages": [{ "messageId": "...", "position": "0" }] }`，position 从 0 开始，使用字符串保留 bigint 精度，不展开正文。

HTTP 出站请求为 JSON，包含顶层 `messageId / interactionId / origin / destination / content / createdAt`。发送在事务外、接受结果返回后异步开始，不跟随重定向。进程崩溃导致已接受但未投递是明确接受的语义。

非法请求为 400；未认证/无权限为 401/403；destination 不存在为 404、已禁用为 409；Message/Interaction 不存在为 404；持久化失败为 500。投递失败仅记录结构化日志，不成为提交错误。

## 验证

为测试指定独立数据库，避免在生产库上运行测试：

```bash
export TEST_DATABASE_URL='postgres://test:test@127.0.0.1:5432/openmessage_test?sslmode=disable'
export DBMATE_DATABASE_URL="$TEST_DATABASE_URL"
pnpm db:migrate
pnpm db:migrate
pnpm check
pnpm test
pnpm test:e2e
pnpm deps:validate
```

集成测试使用真实 PostgreSQL，验证四表约束、并发 position 分配、事务回滚和热更新。Cucumber 启动真实 Core HTTP 服务与两个 HTTP Endpoint，验证 A/B 双向闭环、未知/禁用/不可达 destination、重复提交和地址热更新。没有测试数据库时部分单元测试会跳过集成项，不能视为完整验收。

CI 包含上述门禁、干净数据库重复迁移、Docker 构建与真实数据库健康 smoke。日志默认不输出消息正文或 SQL 参数。

## 目录

- `src/modules/`：Message、Interaction、Endpoint 的应用契约与业务规则。
- `src/adapters/`：PostgreSQL 持久化与健康探针、best-effort HTTP 投递。
- `src/interfaces/`：认证、schema 校验、HTTP DTO 和错误映射。
- `src/server/`：Fastify 插件与依赖装配，不承载业务规则。
- `src/shared/`：CQRS、数据库连接、错误与通用基础设施。
- `db/migrations/`：DBMate migration；禁止手工修改业务库结构。
