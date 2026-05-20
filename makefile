.PHONY: dev db-reset 
dev:
	docker compose --env-file .env -f ./infra/dev/docker-compose.dev.yml up -d

db-reset:
	bunx prisma migrate reset --force