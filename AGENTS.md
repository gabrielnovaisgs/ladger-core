always use de version node version in .nvmrc file
- Use `nvm use` before running any command

Default to using Bun instead of Node.js.

- Use `bun <file>` instead of `node <file>` or `ts-node <file>`
- Use `bun test` instead of `jest` or `vitest`
- Use `bun build <file.html|file.ts|file.css>` instead of `webpack` or `esbuild`
- Use `bun install` instead of `npm install` or `yarn install` or `pnpm install`
- Use `bun run <script>` instead of `npm run <script>` or `yarn run <script>` or `pnpm run <script>`
- Use `bunx <package> <command>` instead of `npx <package> <command>`
- Bun automatically loads .env, so don't use dotenv.

## APIs

- `Bun.serve()` supports WebSockets, HTTPS, and routes. Don't use `express`.
- `bun:sqlite` for SQLite. Don't use `better-sqlite3`.
- `Bun.redis` for Redis. Don't use `ioredis`.
- `Bun.sql` for Postgres. Don't use `pg` or `postgres.js`.
- `WebSocket` is built-in. Don't use `ws`.
- Prefer `Bun.file` over `node:fs`'s readFile/writeFile
- Bun.$`ls` instead of execa.

## Testing

Use `bun test` to run tests.
Use `bun test:domain` to run only domain tests.
Use `bun test:infra` to run only infrastructure tests.
Use `bun test:e2e` to run only e2e tests.


# Architecture

The project follows a Domain-Driven Design (DDD) architecture with a clear separation of concerns.

## Project Structure

The project is organized into 2 main layers:

```
ladger-core/
├── src/
│   ├── domain/
│   └── infra/
└── package.json
```

## Domain Layer

The domain layer is the heart of the application. It contains the core business logic and entities.


## Infrastructure Layer

The infrastructure layer handles the technical details of the application, such as database connections and external services.

# Docs
You can find docs for this project in `docs/` directory.

## Agents

You can find docs for agents in `docs/agents/` directory.
Each sub agent has a dedicated file with its instructions, persona, etc. 
Example: in `docs/agents/backlog-agent.md` you can find the instructions for the backlog agent.

## ADRs

You can find ADRs in `docs/adr/` directory. Reference ADR to get a context about previous architectural decisions.

## Tasks

You can find tasks in `docs/tasks/` directory:

## Learning

You can find and write about new knowledges in `docs/learning/` directory
When user wants to take a note about something, create a new file in `docs/learning/` directory with the name of the topic and the extension `.md` and write the note in the file.

For more information, read the Bun API docs in `node_modules/bun-types/docs/**.mdx`.
