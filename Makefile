.PHONY: dev-backend dev-frontend test up down

dev-backend:   ## API on :8080 (dev profile: demo data, admin@playme.local / Admin#12345)
	cd backend && ./mvnw spring-boot:run

dev-frontend:  ## React dev server on :5173, proxies /api to :8080
	cd frontend && npm install && npm run dev

test:
	cd backend && ./mvnw -B verify
	cd frontend && npm ci && npm run lint && npm test

up:
	docker compose up --build

down:
	docker compose down
