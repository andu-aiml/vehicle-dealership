# Database Schema Design — AutoLot Pro

## Overview

The schema is designed around a vehicle lifecycle management system with append-only audit logs for compliance and damage investigation.

## Entity Relationship Diagram

```
┌──────────┐     ┌──────────────────────┐     ┌──────────────┐
│  Users   │────▶│      Vehicles        │◀────│  Customers   │
│          │     │                      │     │              │
│ id       │     │ id                   │     │ id           │
│ name     │     │ vin (unique)         │     │ name         │
│ email    │     │ make, model, year    │     │ phone        │
│ password │     │ body_style           │     │ email        │
│ role     │     │ engine_type          │     └──────────────┘
│          │     │ mileage, color       │           │
└──────────┘     │ transmission         │           │
     │           │ battery_capacity     │     ┌─────┴────────┐
     │           │ source               │     │ Reservations │
     │           │ acquisition_price    │     │              │
     │           │ list_price           │     │ vehicle_id   │
     │           │ status               │     │ customer_id  │
     │           │ current_holder_id ──▶│     │ agent_id     │
     │           │ photos[]             │     │ status       │
     │           └──────────────────────┘     │ expires_at   │
     │                    │                   └──────────────┘
     │                    │
     ▼                    ▼
┌────────────────┐ ┌─────────────────────┐ ┌───────────────┐
│ CustodyLog     │ │ VehicleStatusHistory │ │ DamageReports │
│ (append-only)  │ │ (append-only)       │ │               │
│                │ │                     │ │ vehicle_id    │
│ vehicle_id     │ │ vehicle_id          │ │ location      │
│ from_user_id   │ │ from_status         │ │ severity      │
│ to_user_id     │ │ to_status           │ │ description   │
│ reason         │ │ changed_by          │ │ photos[]      │
│ started_at     │ │ note                │ │ status        │
│ ended_at       │ │ changed_at          │ │ discovered_at │
│ grace_period   │ └─────────────────────┘ │ occurred_at   │
└────────────────┘                         │ reporter_id   │
                                           │ attribution   │
                    ┌──────────────┐       │ costs         │
                    │    Sales     │       └───────────────┘
                    │              │
                    │ vehicle_id   │
                    │ customer_id  │
                    │ agent_id     │
                    │ final_price  │
                    │ trade_in     │
                    │ sold_at      │
                    │ handed_over  │
                    └──────────────┘
```

## Collections Detail

### `users`
| Field | Type | Notes |
|---|---|---|
| name | String | Required |
| email | String | Unique, lowercase, indexed |
| password | String | bcrypt hashed |
| role | Enum | lot_helper \| sales_agent \| supervisor |
| timestamps | Auto | createdAt, updatedAt |

**Indexes**: `{ email: 1 }`, `{ role: 1 }`

### `vehicles`
| Field | Type | Notes |
|---|---|---|
| vin | String | Unique, uppercase, indexed |
| make, model | String | Required, text-indexed for search |
| year | Number | 1900–2030 |
| bodyStyle | Enum | sedan, suv, truck, hatchback, coupe, van |
| engineType | Enum | gasoline, diesel, electric, hybrid |
| mileage | Number | Min 0 |
| color | String | Required |
| transmission | Enum | automatic, manual, cvt |
| batteryCapacity | Number | Required for electric vehicles |
| source | Enum | auction, trade-in, private-seller, wholesale |
| acquisitionPrice | Number | Min 0 |
| acquisitionDate | Date | |
| listPrice | Number | Supervisor-only field |
| status | Enum | 8 lifecycle states |
| currentHolderId | ObjectId → User | Denormalized for read perf |
| photos | [String] | Cloudinary URLs or data URIs |

**Indexes**: `{ status: 1 }`, `{ make: 1, model: 1 }`, `{ year: 1 }`, `{ listPrice: 1 }`, `{ bodyStyle: 1 }`, `{ engineType: 1 }`, `{ vin: 1 }`, text index on all string fields

### `vehiclestatushistories` (append-only)
| Field | Type | Notes |
|---|---|---|
| vehicleId | ObjectId → Vehicle | |
| fromStatus | Enum \| null | null for initial acquisition |
| toStatus | Enum | |
| changedBy | ObjectId → User | |
| note | String | Optional |
| changedAt | Date | |

**Index**: `{ vehicleId: 1, changedAt: -1 }`

### `damagereports`
| Field | Type | Notes |
|---|---|---|
| vehicleId | ObjectId → Vehicle | |
| location | Enum | 27 body locations |
| severity | Enum | minor, moderate, major, severe |
| description | String | |
| photos | [String] | |
| status | Enum | open → assessed → in-repair → repaired/accepted-as-is/written-off |
| discoveredAt | Date | When found |
| occurredAt | Date? | When it happened (if known) |
| reporterId | ObjectId → User | |
| attribution | Enum | source-chargeback or dealership-cost |
| estimatedCost, actualCost | Number? | |
| sourceChargebackAmount | Number? | |

**Indexes**: `{ vehicleId: 1 }`, `{ status: 1 }`, `{ severity: 1 }`, `{ discoveredAt: -1 }`

### `custodylogs` (append-only)
| Field | Type | Notes |
|---|---|---|
| vehicleId | ObjectId → Vehicle | |
| fromUserId | ObjectId → User \| null | |
| toUserId | ObjectId → User | |
| reason | String | |
| startedAt | Date | |
| endedAt | Date? | |
| gracePeriodMinutes | Number? | 240 for test drives |

**Indexes**: `{ vehicleId: 1, startedAt: -1 }`, `{ toUserId: 1 }`

## Schema Versioning Strategy

- Schemas are defined in Mongoose with validation rules and defaults
- New fields can be added with `default` values for backward compatibility
- Breaking schema changes would use a migration script pattern:
  1. Create migration script in `server/src/migrations/`
  2. Run migration before deploying updated code
  3. Mongoose's flexible schema handles additive changes gracefully

## Key Design Decisions

### Denormalized `currentHolderId`
**Trade-off**: Read performance vs write complexity. We chose to denormalize because "who has this vehicle?" is the most frequently asked question on a lot. Every handoff update is already an explicit operation, so maintaining consistency is straightforward.

### Damage Investigation Query
The investigation reconstructs the access window by:
1. Finding the last clean inspection (status change to `inspecting` or `lot-ready`) before damage discovery
2. Querying all custody logs between that inspection and the damage timestamp
3. Extracting unique staff members from those logs with their holding periods

### Cost Attribution
Automatically set at damage report creation based on vehicle status:
- Status is pre-lot-ready (acquired/inspecting/reconditioning) → `source-chargeback`
- Status is lot-ready or later → `dealership-cost`

This is deterministic and prevents disputes about when damage occurred relative to inspection.
