# TaskFlow API

A RESTful task management API built with Spring Boot 3, secured with JWT authentication and Redis-backed token invalidation. Exposes a fully documented OpenAPI interface via Swagger UI.

---

## Table of Contents

- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Configuration](#configuration)
- [API Reference](#api-reference)
- [Authentication Flow](#authentication-flow)
- [Project Structure](#project-structure)
- [Running Tests](#running-tests)

---

## Overview

Task Manager API provides a secure backend for managing tasks through a stateless REST interface. Users register and authenticate via JWT tokens. Logout is enforced by storing invalidated tokens in a Redis blacklist, preventing reuse before expiry. All task operations require a valid Bearer token.

The API supports creating, reading, updating, and deleting tasks, with optional filtering by status (`TODO`, `IN_PROGRESS`, `DONE`).

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Java 17 |
| Framework | Spring Boot 3.2 |
| Persistence | Spring Data JPA, PostgreSQL |
| Security | Spring Security, JWT (jjwt 0.11.5) |
| Token Blacklist | Redis (Spring Data Redis) |
| Validation | Jakarta Bean Validation |
| Documentation | Springdoc OpenAPI 2.3 / Swagger UI |
| Build | Maven |
| Utilities | Lombok |

---

## Architecture

The application follows a standard layered architecture:

<img width="1263" height="847" alt="image" src="https://github.com/user-attachments/assets/557ee939-643d-4218-a6e3-c6959b629846" />


Security is handled by a custom `OncePerRequestFilter` (`JwtAuthFilter`) that intercepts every request, checks the Redis blacklist, validates the JWT, and populates the `SecurityContext`. The session policy is fully stateless.

---

## Getting Started

### Prerequisites

- Java 17+
- Maven 3.8+
- PostgreSQL 14+
- Redis 6+

### 1. Clone the repository

```bash
git clone https://github.com/your-username/task-manager.git
cd task-manager
```

### 2. Create the database

```sql
CREATE DATABASE taskdb;
```

### 3. Configure the application

Copy `src/main/resources/application.properties` and update the values for your environment (see [Configuration](#configuration)).

### 4. Build and run

```bash
mvn clean install
mvn spring-boot:run
```

The server starts on `http://localhost:8080`.

### 5. Open Swagger UI

```
http://localhost:8080/swagger-ui.html
```

Use the **Authorize** button to enter your Bearer token before calling protected endpoints.

---

## Configuration

All configuration lives in `src/main/resources/application.properties`.

```properties
# Server
server.port=8080

# PostgreSQL
spring.datasource.url=jdbc:postgresql://localhost:5432/taskdb
spring.datasource.username=postgres
spring.datasource.password=yourpassword

# JPA
spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=true

# Redis
spring.data.redis.host=localhost
spring.data.redis.port=6379
spring.data.redis.password=

# JWT
app.jwt.secret=YOUR_BASE64_ENCODED_SECRET
app.jwt.expiration=86400000
```

**Important:** Replace `app.jwt.secret` with a cryptographically strong Base64-encoded key before deploying. Never commit real secrets to version control.

---

## API Reference

### Authentication

| Method | Endpoint | Description | Auth required |
|---|---|---|---|
| POST | `/api/auth/register` | Register a new user | No |
| POST | `/api/auth/login` | Login and receive a JWT | No |
| POST | `/api/auth/logout` | Invalidate the current token | Yes |

### Tasks

| Method | Endpoint | Description | Auth required |
|---|---|---|---|
| POST | `/api/tasks` | Create a task | Yes |
| GET | `/api/tasks` | List all tasks (optional `?status=` filter) | Yes |
| GET | `/api/tasks/{id}` | Get a task by ID | Yes |
| PUT | `/api/tasks/{id}` | Update a task | Yes |
| DELETE | `/api/tasks/{id}` | Delete a task | Yes |

#### Task status values

`TODO` `IN_PROGRESS` `DONE`

#### Example: Register

```json
POST /api/auth/register
{
  "username": "john",
  "email": "john@example.com",
  "password": "secret123"
}
```

#### Example: Create task

```http
POST /api/tasks
Authorization: Bearer <token>

{
  "title": "Write unit tests",
  "description": "Cover the service layer",
  "status": "TODO"
}
```

---

## Authentication Flow

1. Client calls `POST /api/auth/register` or `POST /api/auth/login` and receives a signed JWT.
2. Client includes the token in the `Authorization: Bearer <token>` header on subsequent requests.
3. `JwtAuthFilter` intercepts every request:
   - Checks the Redis blacklist for the token key `blacklist:<token>`.
   - Validates the JWT signature and expiry.
   - Loads the user details and sets the `SecurityContext`.
4. On `POST /api/auth/logout`, the token is written to Redis with a TTL equal to its remaining validity period, effectively blacklisting it until natural expiry.

---

## Project Structure

```
src/main/java/com/taskmanager/
├── config/
│   ├── RedisConfig.java
│   ├── SecurityConfig.java
│   └── SwaggerConfig.java
├── controller/
│   ├── AuthController.java
│   └── TaskController.java
├── dto/
│   ├── AuthResponseDTO.java
│   ├── LoginRequestDTO.java
│   ├── RegisterRequestDTO.java
│   ├── TaskRequestDTO.java
│   └── TaskResponseDTO.java
├── exception/
│   ├── GlobalExceptionHandler.java
│   └── ResourceNotFoundException.java
├── model/
│   ├── Role.java
│   ├── Task.java
│   ├── TaskStatus.java
│   └── User.java
├── repository/
│   ├── TaskRepository.java
│   └── UserRepository.java
├── security/
│   ├── CustomUserDetailsService.java
│   ├── JwtAuthFilter.java
│   └── JwtUtil.java
└── service/
    ├── AuthService.java
    ├── TaskService.java
    └── impl/
        ├── AuthServiceImpl.java
        └── TaskServiceImpl.java
```

---

## Running Tests

```bash
mvn test
```

The test suite uses `spring-boot-starter-test` and `spring-security-test`. A context load test is included as a baseline; extend `TaskManagerApplicationTests` with unit and integration tests as the project grows.

---

## License

This project is released under the [MIT License](LICENSE).

## Daymark web app

Daymark is a Spring Boot task workspace with a list, a status board, search, and task editing. The welcome page opens in demo mode with sample tasks saved in your browser. Sign in or create an account to work with the server’s shared task list.

In board view, drag a card by its grip or use its **Move to** menu to change its status. Select **Undo** in the confirmation to restore its previous status.

Open **Practice** for 54 problems grouped by coding and maths patterns. Each title opens the original problem. Check a problem after solving it to record one completion on your 365-day activity graph. Sign in to keep practice progress in your account. Demo progress stays in your browser. [LeetCode](https://leetcode.com/studyplan/leetcode-75/) · [Codeforces](https://codeforces.com/problemset) · [Project Euler](https://projecteuler.net/archives)

## Run the application

Start PostgreSQL and Redis, then create a PostgreSQL database named `taskdb`. From the repository root, run the following with a Java 17 JDK and Maven installed.

```powershell
cd task-manager
$env:TASK_DB_USER = "postgres"
$env:TASK_DB_PASSWORD = "<your PostgreSQL password>"
mvn spring-boot:run
```

Open [Daymark](http://localhost:8080) or the [Swagger API UI](http://localhost:8080/swagger-ui.html). From the same directory, run `mvn test` to verify that Spring starts with the configured database.

| Variable | Default |
| --- | --- |
| `TASK_DB_URL` | `jdbc:postgresql://localhost:5432/taskdb` |
| `TASK_DB_USER` | `postgres` |
| `TASK_DB_PASSWORD` | Empty |
| `TASK_REDIS_HOST` | `localhost` |
| `TASK_REDIS_PORT` | `6379` |
| `TASK_REDIS_PASSWORD` | Empty |
| `TASK_REDIS_TLS` | `false` |
| `TASK_JWT_SECRET` | A random signing key generated on startup. Set a base64-encoded key of at least 32 bytes to keep sessions valid across restarts. |
| `TASK_FRONTEND_ORIGIN` | Empty. Set to the exact HTTPS origin of a separately hosted frontend. |

For a frontend-only preview, run this from the repository root with Python 3 and open [the demo](http://localhost:4173).

```powershell
python -m http.server 4173 --bind 127.0.0.1 --directory task-manager/src/main/resources/static
```

## Deploy on free plans

1. Create a Neon Free PostgreSQL database and an Upstash Free Redis database. Use the Redis TCP endpoint with TLS. [Neon Free plan](https://neon.com/docs/introduction/plans) · [Upstash Free plan](https://upstash.com/pricing/redis)
2. Connect this repository to Render as a Blueprint and select the branch containing `render.yaml`. The Blueprint creates a Free Docker web service and generates the JWT signing key. Supply the database username and password separately from the JDBC URL, which has the form `jdbc:postgresql://<host>/<database>?sslmode=require`. Enter the Redis hostname, port, and password in Render. [Render Blueprints](https://render.com/docs/infrastructure-as-code)
3. In GitHub, choose **Settings → Pages → GitHub Actions**. Add a repository Actions variable named `DAYMARK_API_ORIGIN` with the deployed Render HTTPS origin. Run **Deploy Daymark frontend** from the Actions tab. [GitHub Pages setup](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

The Blueprint allows requests from `https://the-onewho-knocks.github.io`. If you publish under a different domain, update `TASK_FRONTEND_ORIGIN` to that exact origin. Keep PostgreSQL and Redis credentials in Render. The Pages artifact contains the frontend and the public API origin.

The Render Free service can take about a minute to wake after inactivity. Signed-in users share the task board, and practice progress is private to each account. [Render Free limits](https://render.com/docs/free)
