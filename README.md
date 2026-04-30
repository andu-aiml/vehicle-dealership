# 🚗 AutoLot Pro — Used Car Dealership Inventory Management System

A full-stack application for managing a used car dealership's inventory — tracking vehicles through their lifecycle, managing damage reports, handling custody transfers, and processing sales.

## Live URL

> **[Deployed URL - TBD after Render deployment]**

## Tech Stack & Platform Choices

| Component | Choice | Justification |
|---|---|---|
| **Runtime** | Node.js v18+ | Required by assignment |
| **Language** | TypeScript | Strongly preferred; provides type safety across the full stack |
| **Backend Framework** | Express.js | Lightweight, battle-tested, widely supported — ideal for a REST API with custom middleware |
| **Database** | MongoDB Atlas (Free M0) | Required by assignment; hosted tier ensures persistence without local setup |
| **ODM** | Mongoose | Required by assignment; provides schema validation, middleware hooks, and clean query API |
| **Frontend** | React + Vite | React for component-based UI, Vite for fast HMR and TypeScript support out of the box |
| **AI Provider** | Google Gemini (gemini-2.0-flash) | Free tier with generous limits; multimodal support for damage photo analysis |
| **Email Service** | Resend | 3,000 emails/month free; clean API, good DX, built for developers |
| **File Storage** | Cloudinary | 25GB free; purpose-built for image uploads with CDN delivery and transformations |
| **Deployment** | Render.com | Free web services for both backend and frontend; supports Node.js natively |

### Why These Choices?
- **Express over Next.js API routes**: Clean separation of concerns. The backend is a pure REST API that any frontend can consume. Easier to test and deploy independently.
- **Vite over CRA**: Vite is the modern standard — faster dev server, better TypeScript support, smaller bundles.
- **Gemini over OpenAI**: Free tier available, multimodal support (text + image analysis for damage photos), no credit card needed to start.
- **Resend over SendGrid**: Simpler API, better developer experience, generous free tier, and modern email templates.

## Features Implemented

### Must-Have ✅
- [x] **Authentication & Authorization** — JWT-based auth with role-based access (lot_helper, sales_agent, supervisor)
- [x] **Vehicle Inventory** — Full CRUD with VIN, make, model, year, body style, engine type, mileage, etc.
- [x] **Lifecycle State Machine** — acquired → inspecting → reconditioning → lot-ready → listed → reserved → sold → handed-over
- [x] **Reservation Auto-Expiry** — 7-day TTL via cron job, auto-returns to "listed"
- [x] **Damage Tracking** — Reports with location, severity, photos, cost attribution (pre/post lot-ready)
- [x] **History & Custody** — Full timeline, custody handoffs with test drive grace period (4 hours)
- [x] **Damage Investigation** — Who-had-access reconstruction between last clean inspection and damage discovery
- [x] **Search & Filtering** — Filter by make, model, year, price, body style, engine type, status, mileage; sort; paginate
- [x] **Free-text Search** — Across VIN, make/model
- [x] **Customer Reservations & Sales** — Reserve, mark sold, hand over with customer records and trade-in info
- [x] **Photo Uploads** — Cloudinary-backed with fallback to base64 inline storage
- [x] **Frontend** — Login, inventory list, vehicle detail (5 tabs), add vehicle form, damage report with body-location picker

### Should-Have ✅
- [x] **AI Integration** — Marketing copy generation & damage photo analysis via Google Gemini
- [x] **Email Notifications** — Event-triggered (lot-ready → agent, major damage → supervisor, reservation ready → customer)
- [x] **Reporting** — Average time-to-sale by body style, damage cost per acquisition source

## Project Structure

```
├── server/                    # Express.js backend
│   ├── src/
│   │   ├── config/            # DB connection, Cloudinary config
│   │   ├── middleware/        # Auth, validation middleware
│   │   ├── models/            # Mongoose schemas (8 models)
│   │   ├── routes/            # API route handlers
│   │   ├── services/          # Business logic (state machine, AI, email)
│   │   ├── utils/             # Custom error classes
│   │   ├── app.ts             # Express app entry point
│   │   └── seed.ts            # Database seed script
│   ├── package.json
│   └── tsconfig.json
├── client/                    # React + Vite frontend
│   ├── src/
│   │   ├── context/           # Auth context provider
│   │   ├── pages/             # Page components
│   │   ├── services/          # API service layer
│   │   ├── types/             # TypeScript type definitions
│   │   ├── App.tsx            # Main app with routing
│   │   └── index.css          # Design system (dark theme)
│   └── package.json
├── README.md
├── DESIGN.md
└── .gitignore
```

## Setup Instructions

### Prerequisites
- Node.js v18+
- npm or yarn

### 1. Clone the repository
```bash
git clone https://github.com/andu-aiml/vehicle-dealership.git
cd vehicle-dealership
```

### 2. Backend setup
```bash
cd server
npm install
cp .env.example .env
# Edit .env with your credentials (see Environment Variables below)
```

### 3. Seed the database
```bash
npm run seed
```

### 4. Start the backend
```bash
npm run dev
# Server runs on http://localhost:5000
```

### 5. Frontend setup (in a new terminal)
```bash
cd client
npm install
npm run dev
# Frontend runs on http://localhost:5173
```

### 6. Open the app
Navigate to http://localhost:5173

### Test Credentials
| Role | Email | Password |
|---|---|---|
| Lot Helper | mike@dealer.com | password123 |
| Sales Agent | tom@dealer.com | password123 |
| Supervisor | james@dealer.com | password123 |

## Environment Variables

See `server/.env.example` for the full list:

| Variable | Description |
|---|---|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Secret key for JWT token signing |
| `JWT_EXPIRES_IN` | Token expiration (default: 7d) |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Cloudinary API secret |
| `GEMINI_API_KEY` | Google Gemini API key |
| `RESEND_API_KEY` | Resend email API key |
| `FRONTEND_URL` | Frontend URL for CORS |

## API Endpoints

### Auth
- `POST /api/auth/register` — Register a new user
- `POST /api/auth/login` — Login and get JWT token
- `GET /api/auth/me` — Get current user info

### Vehicles
- `POST /api/vehicles` — Create a vehicle (lot_helper, supervisor)
- `GET /api/vehicles` — List vehicles with filters, search, sort, pagination
- `GET /api/vehicles/:id` — Get vehicle detail with related data
- `PATCH /api/vehicles/:id` — Update vehicle fields
- `PATCH /api/vehicles/:id/status` — Transition lifecycle state
- `POST /api/vehicles/:id/photos` — Upload photos
- `GET /api/vehicles/:id/history` — Full event timeline
- `POST /api/vehicles/:id/handoff` — Transfer custody
- `POST /api/vehicles/:id/reserve` — Reserve for customer
- `POST /api/vehicles/:id/sell` — Mark as sold
- `POST /api/vehicles/:id/handover` — Hand over to customer

### Damage
- `POST /api/vehicles/:vehicleId/damage` — File a damage report
- `PATCH /api/damage/:id` — Update damage report
- `GET /api/vehicles/:vehicleId/damage-investigation/:damageId` — Investigate who had access

### AI
- `POST /api/ai/describe-listing` — Generate marketing copy
- `POST /api/ai/damage-from-photo` — Analyze damage from photo

### Reports
- `GET /api/reports/time-to-sale` — Avg time-to-sale by body style
- `GET /api/reports/damage-cost` — Damage cost per acquisition source
- `GET /api/reports/inventory-summary` — Quick stats

## Assumptions & Trade-offs

1. **current_holder_id denormalized on Vehicle**: Chose denormalization for read performance. The current holder is frequently queried, and deriving from custody logs on every read would be expensive. The trade-off is maintaining consistency on every handoff.

2. **Reservation auto-expiry via cron**: Runs hourly, not per-second. Acceptable ~1 hour max delay for expiry. A more production-ready approach would use MongoDB TTL indexes or Redis.

3. **Photo storage fallback**: If Cloudinary isn't configured, photos are stored as base64 data URIs in MongoDB. This works for development but would be replaced by proper object storage in production.

4. **State machine permissions**: Supervisors can perform any transition. Lot helpers handle pre-listing transitions; sales agents handle post-listing. This matches the operational reality of a dealership.

5. **Damage cost attribution**: Automatically determined at report time based on vehicle status. Post-lot-ready = dealership cost, pre-lot-ready = source chargeback. This is deterministic and non-editable.

6. **Email delivery**: Using Resend's sandbox domain (onboarding@resend.dev). In production, would configure a verified domain for better deliverability.
