# Esquema y diccionario de datos

Documento derivado de las declaraciones `CREATE TABLE` de database/*.sql. Los archivos SQL son la fuente de verdad; al agregar o cambiar una migracion, vuelve a generar/revisar este diccionario. `PK` indica clave primaria, `FK` referencia y `required` columna NOT NULL.

## Diagrama entidad-relacion principal

```mermaid
erDiagram
  PROVINCES ||--o{ CANTONS : contains
  PROVINCES ||--o{ PLACES : locates
  PROVINCES ||--o{ GLOSSARY : relates
  CANTONS ||--o{ PLACES : located_in
  USERS ||--o{ TRIPS : owns
  TRIPS ||--o{ TRIP_STOPS : contains
  TRIPS ||--o{ TRIP_EXPENSES : tracks
  TRIPS ||--o{ PACKING_ITEMS : includes
  USERS ||--o{ VISITS : records
  PLACES ||--o{ VISITS : destination
  USERS ||--o{ REVIEWS : writes
  PLACES ||--o{ REVIEWS : receives
  USERS ||--o{ FAVORITES : saves
  PLACES ||--o{ FAVORITES : saved_place
  USERS ||--o{ AGENT_CONVERSATIONS : owns
  AGENT_CONVERSATIONS ||--o{ AGENT_MESSAGES : contains
  USERS ||--o{ AGENT_MEMORIES : consents_to
  USERS ||--o{ AI_AGENT_RUNS : starts
  USERS ||--o{ USER_PREFERENCES : configures
  USERS ||--o{ COMMUNITY_PHOTOS : posts
  USERS ||--o{ PLACE_CORRECTIONS : submits
  USERS ||--o{ BUSINESS_CLAIMS : claims
  SHARED_ROUTES ||--o{ SHARED_ROUTE_STOPS : contains
  PLACES ||--o{ SHARED_ROUTE_STOPS : destination
  USERS ||--o{ FRIENDSHIPS : participates
  USERS ||--o{ USER_STAMPS : earns
  STAMP_DEFINITIONS ||--o{ USER_STAMPS : awards
```

El rol se almacena como `users.role` con restriccion de valores; no existe una tabla `roles` independiente. Los registros de baja conservan solo `account_removals.removed_at` para evitar guardar la identidad eliminada.
La asociacion `user_stamps.stamp_slug` con `stamp_definitions.slug` es logica: el DDL actual no declara una FK para esa columna. Las relaciones compuestas de ubicacion son `places(province_slug, canton_code) -> cantons(province_slug, code)` y `users(home_province_slug, home_canton_code) -> cantons(province_slug, code)`.

## Diccionario por tabla

### `rutea.admin_action_logs`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `bigint` | PK | `admin-action-logs.sql` |
| `actor_user_id` | `uuid` | FK -> rutea.users.id | `admin-action-logs.sql` |
| `action` | `text` | required | `admin-action-logs.sql` |
| `entity` | `text` | required | `admin-action-logs.sql` |
| `entity_id` | `text` | required | `admin-action-logs.sql` |
| `metadata` | `jsonb` | required | `admin-action-logs.sql` |
| `created_at` | `timestamptz` | required | `admin-action-logs.sql` |

### `rutea.admin_search_analytics`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `bigint` | PK | `admin-search-analytics.sql` |
| `event_type` | `text` | required | `admin-search-analytics.sql` |
| `search_term` | `text` | required | `admin-search-analytics.sql` |
| `place_slug` | `text` | FK -> rutea.places.slug | `admin-search-analytics.sql` |
| `created_at` | `timestamptz` | required | `admin-search-analytics.sql` |

### `rutea.agent_conversations`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `agent-memory.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `agent-memory.sql` |
| `agent_id` | `text` | required | `agent-memory.sql` |
| `title` | `text` |  | `agent-memory.sql` |
| `summary` | `text` |  | `agent-memory.sql` |
| `context_ref` | `jsonb` | required | `agent-memory.sql` |
| `status` | `text` | required | `agent-memory.sql` |
| `message_count` | `integer` | required | `agent-memory.sql` |
| `created_at` | `timestamptz` | required | `agent-memory.sql` |
| `updated_at` | `timestamptz` | required | `agent-memory.sql` |

### `rutea.agent_messages`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `agent-memory.sql` |
| `conversation_id` | `uuid` | required, FK -> rutea.agent_conversations.id | `agent-memory.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `agent-memory.sql` |
| `role` | `text` | required | `agent-memory.sql` |
| `content` | `text` | required | `agent-memory.sql` |
| `created_at` | `timestamptz` | required | `agent-memory.sql` |
| `expires_at` | `timestamptz` | required | `agent-memory.sql` |

### `rutea.agent_memories`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `agent-memory.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `agent-memory.sql` |
| `kind` | `text` | required | `agent-memory.sql` |
| `key` | `text` | required | `agent-memory.sql` |
| `value` | `text` | required | `agent-memory.sql` |
| `source_agent` | `text` |  | `agent-memory.sql` |
| `confidence` | `numeric(3, 2)` | required | `agent-memory.sql` |
| `embedding` | `jsonb` |  | `agent-memory.sql` |
| `pinned` | `boolean` | required | `agent-memory.sql` |
| `last_used_at` | `timestamptz` |  | `agent-memory.sql` |
| `created_at` | `timestamptz` | required | `agent-memory.sql` |
| `updated_at` | `timestamptz` | required | `agent-memory.sql` |
| `deleted_at` | `timestamptz` |  | `agent-memory.sql` |

### `rutea.cantons`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `code` | `smallint` | PK | `cantones.sql` |
| `province_slug` | `text` | required, FK -> rutea.provinces.slug | `cantones.sql` |
| `name` | `text` | required | `cantones.sql` |

### `rutea.ai_agent_runs`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `bigint` | PK | `catalogo-filtros-agentes.sql` |
| `user_id` | `uuid` | FK -> rutea.users.id | `catalogo-filtros-agentes.sql` |
| `agent_slug` | `text` | required | `catalogo-filtros-agentes.sql` |
| `status` | `text` | required | `catalogo-filtros-agentes.sql` |
| `duration_ms` | `integer` | required | `catalogo-filtros-agentes.sql` |
| `created_at` | `timestamptz` | required | `catalogo-filtros-agentes.sql` |

### `rutea.provinces`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `slug` | `text` | PK | `catalogo-schema.sql` |
| `name` | `text` | required | `catalogo-schema.sql` |
| `curiosity` | `text` | required | `catalogo-schema.sql` |
| `source_url` | `text` | required | `catalogo-schema.sql` |
| `reviewed_on` | `date` | required | `catalogo-schema.sql` |

### `rutea.places`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `slug` | `text` | PK | `catalogo-schema.sql` |
| `province_slug` | `text` | required, FK -> rutea.provinces.slug | `catalogo-schema.sql` |
| `name` | `text` | required | `catalogo-schema.sql` |
| `visit_notes` | `text` | required | `catalogo-schema.sql` |
| `reviewed_on` | `date` | required | `catalogo-schema.sql` |

### `rutea.place_links`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `place_slug` | `text` | PK, required, FK -> rutea.places.slug | `catalogo-schema.sql` |
| `kind` | `text` | PK, required | `catalogo-schema.sql` |
| `label` | `text` | required | `catalogo-schema.sql` |
| `url` | `text` | PK, required | `catalogo-schema.sql` |

### `rutea.glossary`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `slug` | `text` | PK | `catalogo-schema.sql` |
| `province_slug` | `text` | FK -> rutea.provinces.slug | `catalogo-schema.sql` |
| `expression` | `text` | required | `catalogo-schema.sql` |
| `language` | `text` | required | `catalogo-schema.sql` |
| `usage_notes` | `text` | required | `catalogo-schema.sql` |
| `source_url` | `text` | required | `catalogo-schema.sql` |
| `reviewed_on` | `date` | required | `catalogo-schema.sql` |

### `rutea.external_cache`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `cache_key` | `text` | PK | `expansion-v2.sql` |
| `provider` | `text` | required | `expansion-v2.sql` |
| `payload` | `jsonb` | required | `expansion-v2.sql` |
| `fetched_at` | `timestamptz` | required | `expansion-v2.sql` |
| `expires_at` | `timestamptz` | required | `expansion-v2.sql` |

### `rutea.fuel_prices`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `fecha` | `date` | PK, required | `expansion-v2.sql` |
| `product_id` | `text` | PK, required | `expansion-v2.sql` |
| `product_name` | `text` | required | `expansion-v2.sql` |
| `price_crc` | `numeric(12, 4)` | required | `expansion-v2.sql` |
| `source` | `text` | required | `expansion-v2.sql` |
| `fetched_at` | `timestamptz` | required | `expansion-v2.sql` |

### `rutea.events`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `slug` | `text` | PK | `expansion-v2.sql` |
| `title` | `text` | required | `expansion-v2.sql` |
| `category` | `text` | required | `expansion-v2.sql` |
| `province_slug` | `text` | FK -> rutea.provinces.slug | `expansion-v2.sql` |
| `canton_code` | `smallint` | FK -> rutea.cantons.code | `expansion-v2.sql` |
| `venue` | `text` | required | `expansion-v2.sql` |
| `address` | `text` |  | `expansion-v2.sql` |
| `latitude` | `numeric(8, 5)` |  | `expansion-v2.sql` |
| `longitude` | `numeric(8, 5)` |  | `expansion-v2.sql` |
| `start_date` | `date` | required | `expansion-v2.sql` |
| `end_date` | `date` | required | `expansion-v2.sql` |
| `is_free` | `boolean` |  | `expansion-v2.sql` |
| `price_notes` | `text` |  | `expansion-v2.sql` |
| `family_friendly` | `boolean` | required | `expansion-v2.sql` |
| `description` | `text` | required | `expansion-v2.sql` |
| `source_name` | `text` | required | `expansion-v2.sql` |
| `source_url` | `text` | required | `expansion-v2.sql` |
| `reviewed_on` | `date` | required | `expansion-v2.sql` |

### `rutea.user_preferences`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `user_id` | `uuid` | PK, FK -> rutea.users.id | `expansion-v2.sql` |
| `interests` | `text[]` | required | `expansion-v2.sql` |
| `dietary_prefs` | `text[]` | required | `expansion-v2.sql` |
| `accessibility_needs` | `text[]` | required | `expansion-v2.sql` |
| `travel_style` | `text` | required | `expansion-v2.sql` |
| `allow_personalization` | `boolean` | required | `expansion-v2.sql` |
| `passport_visibility` | `text` | required | `expansion-v2.sql` |
| `updated_at` | `timestamptz` | required | `expansion-v2.sql` |

### `rutea.trips`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `expansion-v2.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `expansion-v2.sql` |
| `title` | `text` | required | `expansion-v2.sql` |
| `province_slug` | `text` | FK -> rutea.provinces.slug | `expansion-v2.sql` |
| `canton_code` | `smallint` | FK -> rutea.cantons.code | `expansion-v2.sql` |
| `start_date` | `date` | required | `expansion-v2.sql` |
| `end_date` | `date` | required | `expansion-v2.sql` |
| `transport_mode` | `text` | required | `expansion-v2.sql` |
| `budget_crc` | `numeric(12, 2)` |  | `expansion-v2.sql` |
| `interests` | `text[]` | required | `expansion-v2.sql` |
| `travelers_count` | `smallint` | required | `expansion-v2.sql` |
| `travel_mode_active` | `boolean` | required | `expansion-v2.sql` |
| `created_at` | `timestamptz` | required | `expansion-v2.sql` |

### `rutea.trip_stops`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `expansion-v2.sql` |
| `trip_id` | `uuid` | required, FK -> rutea.trips.id | `expansion-v2.sql` |
| `day_number` | `smallint` | required | `expansion-v2.sql` |
| `stop_order` | `smallint` | required | `expansion-v2.sql` |
| `place_slug` | `text` | FK -> rutea.places.slug | `expansion-v2.sql` |
| `custom_name` | `text` |  | `expansion-v2.sql` |
| `latitude` | `numeric(8, 5)` |  | `expansion-v2.sql` |
| `longitude` | `numeric(8, 5)` |  | `expansion-v2.sql` |
| `estimated_cost_crc` | `numeric(12, 2)` | required | `expansion-v2.sql` |
| `cost_is_estimate` | `boolean` | required | `expansion-v2.sql` |
| `notes` | `text` |  | `expansion-v2.sql` |
| `visited_in_trip` | `boolean` | required | `expansion-v2.sql` |

### `rutea.trip_expenses`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `expansion-v2.sql` |
| `trip_id` | `uuid` | required, FK -> rutea.trips.id | `expansion-v2.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `expansion-v2.sql` |
| `description` | `text` | required | `expansion-v2.sql` |
| `category` | `text` | required | `expansion-v2.sql` |
| `amount` | `numeric(12, 2)` | required | `expansion-v2.sql` |
| `currency` | `text` | required | `expansion-v2.sql` |
| `is_estimate` | `boolean` | required | `expansion-v2.sql` |
| `paid_by` | `text` | required | `expansion-v2.sql` |
| `split_between` | `smallint` | required | `expansion-v2.sql` |
| `created_at` | `timestamptz` | required | `expansion-v2.sql` |

### `rutea.packing_items`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `expansion-v2.sql` |
| `trip_id` | `uuid` | required, FK -> rutea.trips.id | `expansion-v2.sql` |
| `label` | `text` | required | `expansion-v2.sql` |
| `category` | `text` | required | `expansion-v2.sql` |
| `packed` | `boolean` | required | `expansion-v2.sql` |

### `rutea.shared_routes`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `expansion-v2.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `expansion-v2.sql` |
| `title` | `text` | required | `expansion-v2.sql` |
| `province_slug` | `text` | FK -> rutea.provinces.slug | `expansion-v2.sql` |
| `theme` | `text` | required | `expansion-v2.sql` |
| `duration_days` | `smallint` | required | `expansion-v2.sql` |
| `summary` | `text` | required | `expansion-v2.sql` |
| `status` | `text` | required | `expansion-v2.sql` |
| `moderation_note` | `text` |  | `expansion-v2.sql` |
| `created_at` | `timestamptz` | required | `expansion-v2.sql` |

### `rutea.shared_route_stops`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `route_id` | `uuid` | PK, required, FK -> rutea.shared_routes.id | `expansion-v2.sql` |
| `stop_order` | `smallint` | PK, required | `expansion-v2.sql` |
| `place_slug` | `text` | required, FK -> rutea.places.slug | `expansion-v2.sql` |
| `note` | `text` |  | `expansion-v2.sql` |

### `rutea.community_photos`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `expansion-v2.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `expansion-v2.sql` |
| `place_slug` | `text` | required, FK -> rutea.places.slug | `expansion-v2.sql` |
| `caption` | `text` | required | `expansion-v2.sql` |
| `image_url` | `text` | required | `expansion-v2.sql` |
| `visibility` | `text` | required | `expansion-v2.sql` |
| `status` | `text` | required | `expansion-v2.sql` |
| `moderation_note` | `text` |  | `expansion-v2.sql` |
| `created_at` | `timestamptz` | required | `expansion-v2.sql` |

### `rutea.place_corrections`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `expansion-v2.sql` |
| `place_slug` | `text` | required, FK -> rutea.places.slug | `expansion-v2.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `expansion-v2.sql` |
| `field_area` | `text` | required | `expansion-v2.sql` |
| `details` | `text` | required | `expansion-v2.sql` |
| `source_url` | `text` |  | `expansion-v2.sql` |
| `status` | `text` | required | `expansion-v2.sql` |
| `moderator_note` | `text` |  | `expansion-v2.sql` |
| `created_at` | `timestamptz` | required | `expansion-v2.sql` |

### `rutea.business_claims`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `expansion-v2.sql` |
| `place_slug` | `text` | required, FK -> rutea.places.slug | `expansion-v2.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `expansion-v2.sql` |
| `business_legal_id` | `text` | required | `expansion-v2.sql` |
| `contact_note` | `text` | required | `expansion-v2.sql` |
| `proposed_hours` | `text` |  | `expansion-v2.sql` |
| `proposed_website` | `text` |  | `expansion-v2.sql` |
| `status` | `text` | required | `expansion-v2.sql` |
| `reviewed_by` | `uuid` | FK -> rutea.users.id | `expansion-v2.sql` |
| `created_at` | `timestamptz` | required | `expansion-v2.sql` |
| `reviewed_at` | `timestamptz` |  | `expansion-v2.sql` |

### `rutea.passport_challenges`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `slug` | `text` | PK | `expansion-v2.sql` |
| `title` | `text` | required | `expansion-v2.sql` |
| `collection` | `text` | required | `expansion-v2.sql` |
| `metric` | `text` | required | `expansion-v2.sql` |
| `threshold` | `smallint` | required | `expansion-v2.sql` |
| `description` | `text` | required | `expansion-v2.sql` |

### `rutea.auth_challenges`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `user_id` | `uuid` | PK, required, FK -> rutea.users.id | `gobernanza.sql` |
| `purpose` | `text` | PK, required | `gobernanza.sql` |
| `token_hash` | `text` | required | `gobernanza.sql` |
| `expires_at` | `timestamptz` | required | `gobernanza.sql` |

### `rutea.account_removals`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `bigint` | PK | `gobernanza.sql` |
| `removed_at` | `timestamptz` | required | `gobernanza.sql` |

### `rutea.google_photo_quota`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `quota_date` | `date` | PK | `google-places-photos.sql` |
| `calls_count` | `integer` | required | `google-places-photos.sql` |
| `updated_at` | `timestamptz` | required | `google-places-photos.sql` |

### `rutea.content_translations`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `entity_type` | `text` | PK, required | `i18n-translations.sql` |
| `entity_id` | `text` | PK, required | `i18n-translations.sql` |
| `lang` | `text` | PK, required | `i18n-translations.sql` |
| `field` | `text` | PK, required | `i18n-translations.sql` |
| `text` | `text` | required | `i18n-translations.sql` |
| `source` | `text` | required | `i18n-translations.sql` |
| `updated_at` | `timestamptz` | required | `i18n-translations.sql` |

### `rutea.translation_daily_usage`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `usage_date` | `date` | PK | `i18n-translations.sql` |
| `calls_count` | `integer` | required | `i18n-translations.sql` |
| `updated_at` | `timestamptz` | required | `i18n-translations.sql` |

### `rutea.integration_logs`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `bigint` | PK | `integraciones.sql` |
| `api` | `text` | required | `integraciones.sql` |
| `ms` | `integer` | required | `integraciones.sql` |

### `rutea.users`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `pasaporte.sql` |
| `email` | `text` | required | `pasaporte.sql` |
| `password_hash` | `text` | required | `pasaporte.sql` |
| `display_name` | `text` | required | `pasaporte.sql` |
| `role` | `text` | required | `pasaporte.sql` |
| `home_province_slug` | `text` | FK -> rutea.provinces.slug | `pasaporte.sql` |
| `home_canton_code` | `smallint` |  | `pasaporte.sql` |

### `rutea.visits`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `pasaporte.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `pasaporte.sql` |
| `place_slug` | `text` | FK -> rutea.places.slug | `pasaporte.sql` |
| `canton_code` | `smallint` | FK -> rutea.cantons.code | `pasaporte.sql` |
| `province_slug` | `text` | FK -> rutea.provinces.slug | `pasaporte.sql` |
| `visited_on` | `date` | required | `pasaporte.sql` |

### `rutea.badges`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `slug` | `text` | PK | `pasaporte.sql` |
| `name` | `text` | required | `pasaporte.sql` |
| `metric` | `text` | required | `pasaporte.sql` |
| `threshold` | `smallint` | required | `pasaporte.sql` |

### `rutea.push_subscriptions`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `bigint` | PK | `push-subscriptions.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `push-subscriptions.sql` |
| `endpoint` | `text` | required | `push-subscriptions.sql` |
| `p256dh` | `text` | required | `push-subscriptions.sql` |
| `auth` | `text` | required | `push-subscriptions.sql` |
| `user_agent` | `text` |  | `push-subscriptions.sql` |
| `created_at` | `timestamptz` | required | `push-subscriptions.sql` |

### `rutea.reviews`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `resenas.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `resenas.sql` |
| `place_slug` | `text` | required, FK -> rutea.places.slug | `resenas.sql` |
| `rating` | `smallint` | required | `resenas.sql` |
| `comment` | `text` | required | `resenas.sql` |
| `status` | `text` | required | `resenas.sql` |
| `moderation_note` | `text` |  | `resenas.sql` |
| `created_at` | `timestamptz` | required | `resenas.sql` |

### `rutea.review_reports`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `review_id` | `uuid` | PK, required, FK -> rutea.reviews.id | `resenas.sql` |
| `user_id` | `uuid` | PK, required, FK -> rutea.users.id | `resenas.sql` |
| `reason` | `text` | required | `resenas.sql` |
| `created_at` | `timestamptz` | required | `resenas.sql` |

### `rutea.favorites`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `user_id` | `uuid` | PK, required, FK -> rutea.users.id | `resenas.sql` |
| `place_slug` | `text` | PK, required, FK -> rutea.places.slug | `resenas.sql` |

### `rutea.stamp_definitions`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `slug` | `text` | PK | `sellos-pasaporte.sql` |
| `title` | `text` | required | `sellos-pasaporte.sql` |
| `description` | `text` | required | `sellos-pasaporte.sql` |
| `collection` | `text` | required | `sellos-pasaporte.sql` |
| `rarity` | `text` | required | `sellos-pasaporte.sql` |
| `shape` | `text` | required | `sellos-pasaporte.sql` |
| `tone` | `text` | required | `sellos-pasaporte.sql` |
| `is_secret` | `boolean` | required | `sellos-pasaporte.sql` |
| `country_code` | `text` | required | `sellos-pasaporte.sql` |
| `condition_type` | `text` | required | `sellos-pasaporte.sql` |
| `condition_key` | `text` |  | `sellos-pasaporte.sql` |
| `threshold` | `integer` | required | `sellos-pasaporte.sql` |

### `rutea.user_stamps`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `user_id` | `uuid` | PK, required, FK -> rutea.users.id | `sellos-pasaporte.sql` |
| `stamp_slug` | `text` | PK, required | `sellos-pasaporte.sql` |
| `unlocked_at` | `timestamptz` | required | `sellos-pasaporte.sql` |
| `verification_method` | `text` | required | `sellos-pasaporte.sql` |
| `evidence_note` | `text` |  | `sellos-pasaporte.sql` |

### `rutea.user_activity_logs`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `id` | `uuid` | PK | `sellos-pasaporte.sql` |
| `user_id` | `uuid` | required, FK -> rutea.users.id | `sellos-pasaporte.sql` |
| `activity_date` | `date` | required | `sellos-pasaporte.sql` |
| `activity_hour` | `smallint` |  | `sellos-pasaporte.sql` |
| `place_slug` | `text` | FK -> rutea.places.slug | `sellos-pasaporte.sql` |
| `canton_code` | `smallint` | FK -> rutea.cantons.code | `sellos-pasaporte.sql` |
| `province_slug` | `text` | FK -> rutea.provinces.slug | `sellos-pasaporte.sql` |
| `country_code` | `text` | required | `sellos-pasaporte.sql` |
| `steps` | `integer` | required | `sellos-pasaporte.sql` |
| `distance_km` | `numeric(7, 2)` | required | `sellos-pasaporte.sql` |
| `elevation_gain` | `boolean` | required | `sellos-pasaporte.sql` |
| `tags` | `text[]` | required | `sellos-pasaporte.sql` |
| `weather_condition` | `text` |  | `sellos-pasaporte.sql` |
| `temperature_c` | `numeric(4, 1)` |  | `sellos-pasaporte.sql` |
| `transport_mode` | `text` |  | `sellos-pasaporte.sql` |
| `companions` | `text` |  | `sellos-pasaporte.sql` |
| `with_pet` | `boolean` | required | `sellos-pasaporte.sql` |
| `gps_verified` | `boolean` | required | `sellos-pasaporte.sql` |
| `notes` | `text` |  | `sellos-pasaporte.sql` |
| `created_at` | `timestamptz` | required | `sellos-pasaporte.sql` |

### `rutea.friendships`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `user_id` | `uuid` | PK, required, FK -> rutea.users.id | `social-year-review.sql` |
| `friend_id` | `uuid` | PK, required, FK -> rutea.users.id | `social-year-review.sql` |
| `status` | `text` | required | `social-year-review.sql` |
| `created_at` | `timestamptz` | required | `social-year-review.sql` |
| `accepted_at` | `timestamptz` |  | `social-year-review.sql` |

### `rutea.year_review_shares`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `user_id` | `uuid` | PK, required, FK -> rutea.users.id | `social-year-review.sql` |
| `review_year` | `smallint` | PK, required | `social-year-review.sql` |
| `visibility` | `text` | required | `social-year-review.sql` |
| `updated_at` | `timestamptz` | required | `social-year-review.sql` |

### `rutea.catalog_embeddings`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `document_key` | `text` | PK | `social-year-review.sql` |
| `document_type` | `text` | required | `social-year-review.sql` |
| `content` | `text` | required | `social-year-review.sql` |
| `embedding` | `jsonb` | required | `social-year-review.sql` |
| `updated_at` | `timestamptz` | required | `social-year-review.sql` |

### `rutea.exchange_rates`

| Columna | Tipo SQL | Claves y nulabilidad | Archivo fuente |
|---|---|---|---|
| `rate_date` | `date` | PK | `tipo-cambio.sql` |
| `buy` | `numeric(12, 4)` | required | `tipo-cambio.sql` |
| `sell` | `numeric(12, 4)` | required | `tipo-cambio.sql` |
| `refreshed_at` | `timestamptz` | required | `tipo-cambio.sql` |
