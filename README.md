# ☁️CloudWise

### 1. Project overview
- **Project name:** CloudWise
- **Name & Roll Number:** Anjali Dewari (`2500321540025`)
- **Problem chosen:** Problem 2 — CloudWise (Fundamental Cloud Computing, 25VA302)
- **Summary:** Rule-based cloud service-model advisor, cost estimator, and elastic scaling simulator on fictional pricing.

---

### 2. System parameters
All official parameters and the fictional ABES Cloud rate card are centralized in one config file: **`backend/config/cloudConfig.js`**.

| Parameter | Value | Where defined |
| --- | --- | --- |
| Target utilisation | `70%` (`0.70`) per instance | `backend/config/cloudConfig.js` (`SYSTEM_PARAMETERS.target_utilization`) |
| Minimum instances | `1` at every hour | `backend/config/cloudConfig.js` (`SYSTEM_PARAMETERS.minimum_instances`) |
| Scale-up delay | `1 hour` (new instances serve traffic from the next hour) | `backend/config/cloudConfig.js` (`SYSTEM_PARAMETERS.scale_up_delay_hours`) |

Formula:

```text
instances_needed = max(minimum_instances, ceil(requests_per_second / (capacity * target_utilization)))
```

---

### 3. Technical architecture
Architecture diagram: [`docs/architecture-diagram.svg`](docs/architecture-diagram.svg)

| Layer | Technology / Platform | Service Model | Why this layer fits |
| --- | --- | --- | --- |
| Frontend (UI) | React 19 + Vite + Chart.js on **Vercel Hobby** (or Netlify Free) | **PaaS** | Managed global edge builds, automatic HTTPS, SPA routing via `vercel.json`, zero server maintenance. |
| Backend (API) | Node.js + Express 5 on **Render Free** (or Vercel serverless) | **PaaS** | Stateless REST API with automatic Git deploys and env var injection; no OS patching required. |
| Database | PostgreSQL on **Neon Free** (serverless Postgres) | **PaaS** | Managed relational storage for saved scenarios (`/scenario/{id}`), scale-to-zero compute, TLS connection via `DATABASE_URL`. |
| Object storage | Not needed | N/A | All inputs and scenario results are structured JSON/relational records; PDF export uses browser print CSS. |
| Source code | **GitHub** (public repository) | **SaaS** | Version control, commit history tracking, and CI/CD deployment trigger. |

The backend is **completely stateless**—no scenario state is stored in server memory or on the local disk.

---

### 4. Proof of zero cost
- **Frontend:** Vercel Hobby Free Tier (no card required)
- **Backend:** Render Free Web Service (750 free instance hours/month, no card required)
- **Database:** Neon Free Serverless Postgres (1 GB storage, scale-to-zero, no card required)
- **Code hosting:** GitHub Free public repository (no card required)

> Confirmation: No credit or debit card was entered on any platform, and no paid or pay-as-you-go plan was started.

---

### 5. Scaling to 800 users
If all 800 students open CloudWise simultaneously:
1. **What fails first:** On free-tier hosting, the **backend instance and database cold-start / connection pool** are the first bottlenecks—Render Free runs a single small instance that sleeps after 15 minutes idle, and opening many concurrent `pg` connections against Neon Free can queue queries during cold wake-up. Static frontend assets on Vercel CDN scale easily.
2. **How elasticity handles it:**
   - **Frontend CDN (edge caching):** absorbs burst traffic with zero origin load.
   - **Stateless backend:** horizontal auto-scaling can spin up additional Node/Express instances behind a load balancer without session loss.
   - **Serverless Postgres + connection pooling (PgBouncer / Neon pooler):** keeps DB connections bounded and scales compute up on demand during spikes, then back to zero when idle.
   - **Caching `/api/config` & stateless `/api/estimate`:** read-heavy calculations require zero DB writes, so they scale linearly with CPU.

---

### 6. Setup and API

### Run locally
```bash
# Backend
cd backend
npm install
cp .env.example .env   # Fill in DATABASE_URL and ROLL_NO
npm run dev            # Runs on http://localhost:5000

# Frontend (new terminal)
cd frontend
npm install
cp .env.example .env   # Defaults to VITE_API_URL=http://localhost:5000
npm run dev            # Runs on http://localhost:5173
```

### Demo admin login (for evaluators)
- **Email:** `admin@cloudwise.in`
- **Password:** `admin123`
- Client-side demo gate only (`frontend/src/config/auth.js`); shareable `/scenario/:id` report URLs remain publicly viewable without logging in.

### Environment variable names (from `.env.example`)
- **Backend (`backend/.env.example`):** `PORT`, `DATABASE_URL`, `ROLL_NO`, `COMMIT_SHA`
- **Frontend (`frontend/.env.example`):** `VITE_API_URL`

### API endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Mandatory hackathon health check (`{ roll_no, problem: 2, commit }`). |
| `GET` | `/api/config` | Returns system parameters and the ABES Cloud rate card from `cloudConfig.js`. |
| `GET` | `/api/db-test` | Verifies PostgreSQL connectivity. |
| `POST` | `/api/estimate` | **Stateless cost estimator.** Accepts workload JSON and returns `recommendation`, `costs` (including `mixed_plan` and `break_even`), and `elasticity`. |
| `POST` | `/api/scenarios` | Validates and saves a new scenario in PostgreSQL. |
| `GET` | `/api/scenarios` | Lists all saved scenarios (newest first). |
| `GET` | `/api/scenarios/:id` | Retrieves a single scenario by UUID. |
| `GET` | `/api/scenarios/:id/analysis` | Returns scenario + recommendation + costs (with mixed plan & break-even) + elasticity in one call. |
| `GET` | `/api/scenarios/:id/cost` | Returns monthly cost comparison for a saved scenario. |
| `GET` | `/api/scenarios/:id/elasticity` | Returns 24-hour elasticity simulation for a saved scenario. |
| `GET` | `/api/scenarios/:id/recommendation` | Returns service/deployment model recommendation and rules. |
| `DELETE` | `/api/scenarios/:id` | Deletes a saved scenario by UUID. |

#### Sample `POST /api/estimate` request
```json
{
  "users": 100,
  "hourly_traffic": [100,100,100,100,100,150,200,300,400,500,600,700,700,600,500,400,300,200,200,150,100,100,100,100],
  "storage_gb": 10,
  "data_out_gb": 10,
  "requires_os_control": false,
  "campus_data": false
}
```

#### Bonus features implemented
- **Break-even chart:** cumulative on-premise vs cloud spend over 60 months showing the exact break-even month.
- **Mixed plan optimizer:** evaluates every VM family and reserved base count (`0..peak`) to automatically find the lowest-cost reserved + on-demand combination.
- **PDF report export:** clean print-optimized report export on `/cost-analysis` and `/scenario/{id}`.

---

### 7. Important links
- **Live demo (frontend):** https://cloudwise-steel-delta.vercel.app
- **Backend `/health`:** https://cloudwise-backend-dnqh.onrender.com/health
- **GitHub repository:** https://github.com/AnjaliDewari19/Cloudwise
- **Demo video (2–3 min):** https://drive.google.com/file/d/1vfRPab2Grxb3SUgFYAC-ABt557qUymC-/view?usp=drive_link

---

### 8. Declaration
This project is my individual work for Cloud Hackathon 2026 (Problem 2 — CloudWise). AI coding assistance (Antigravity / Chatgpt) was used to help refactor configuration, fix bugs, add bonus cost/break-even features, polish UI/CSS, and draft documentation. I can explain every file and make a live change during the viva.
