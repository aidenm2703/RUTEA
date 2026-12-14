# Modelo de datos de RUTEA

Esquema generado desde las migraciones SQL del repositorio el 2026-12-14 con PostgreSQL compatible (PGlite). Incluye estructura, claves y relaciones declaradas; confirmar contra la base productiva antes de cambios de datos.

## Diagrama entidad-relacion

```mermaid
erDiagram
  users ||--o{ admin_action_logs : "admin_action_logs_actor_user_id_fkey"
  places ||--o{ admin_search_analytics : "admin_search_analytics_place_slug_fkey"
  users ||--o{ agent_conversations : "agent_conversations_user_id_fkey"
  users ||--o{ agent_memories : "agent_memories_user_id_fkey"
  agent_conversations ||--o{ agent_messages : "agent_messages_conversation_id_fkey"
  users ||--o{ agent_messages : "agent_messages_user_id_fkey"
  users ||--o{ ai_agent_runs : "ai_agent_runs_user_id_fkey"
  users ||--o{ auth_challenges : "auth_challenges_user_id_fkey"
  places ||--o{ business_claims : "business_claims_place_slug_fkey"
  users ||--o{ business_claims : "business_claims_user_id_fkey"
  users ||--o{ business_claims : "business_claims_reviewed_by_fkey"
  provinces ||--o{ business_profiles : "business_profiles_province_slug_fkey"
  users ||--o{ business_profiles : "business_profiles_user_id_fkey"
  provinces ||--o{ cantons : "cantons_province_slug_fkey"
  users ||--o{ community_likes : "community_likes_user_id_fkey"
  places ||--o{ community_photos : "community_photos_place_slug_fkey"
  users ||--o{ community_photos : "community_photos_user_id_fkey"
  cantons ||--o{ events : "events_canton_code_fkey"
  provinces ||--o{ events : "events_province_slug_fkey"
  places ||--o{ favorites : "favorites_place_slug_fkey"
  users ||--o{ favorites : "favorites_user_id_fkey"
  users ||--o{ friendships : "friendships_friend_id_fkey"
  users ||--o{ friendships : "friendships_user_id_fkey"
  provinces ||--o{ glossary : "glossary_province_slug_fkey"
  users ||--o{ google_calendar_connections : "google_calendar_connections_user_id_fkey"
  trip_stops ||--o{ google_calendar_events : "google_calendar_events_stop_id_fkey"
  trips ||--o{ google_calendar_events : "google_calendar_events_trip_id_fkey"
  users ||--o{ google_calendar_events : "google_calendar_events_user_id_fkey"
  users ||--o{ google_calendar_oauth_states : "google_calendar_oauth_states_user_id_fkey"
  users ||--o{ insight_feedback : "insight_feedback_user_id_fkey"
  trips ||--o{ packing_items : "packing_items_trip_id_fkey"
  places ||--o{ place_corrections : "place_corrections_place_slug_fkey"
  users ||--o{ place_corrections : "place_corrections_user_id_fkey"
  places ||--o{ place_links : "place_links_place_slug_fkey"
  cantons ||--o{ places : "places_province_slug_canton_code_fkey"
  cantons ||--o{ places : "places_province_slug_canton_code_fkey"
  cantons ||--o{ places : "places_province_slug_canton_code_fkey"
  cantons ||--o{ places : "places_province_slug_canton_code_fkey"
  provinces ||--o{ places : "places_province_slug_fkey"
  users ||--o{ push_subscriptions : "push_subscriptions_user_id_fkey"
  reviews ||--o{ review_reports : "review_reports_review_id_fkey"
  users ||--o{ review_reports : "review_reports_user_id_fkey"
  places ||--o{ reviews : "reviews_place_slug_fkey"
  users ||--o{ reviews : "reviews_user_id_fkey"
  places ||--o{ shared_route_stops : "shared_route_stops_place_slug_fkey"
  shared_routes ||--o{ shared_route_stops : "shared_route_stops_route_id_fkey"
  provinces ||--o{ shared_routes : "shared_routes_province_slug_fkey"
  users ||--o{ shared_routes : "shared_routes_user_id_fkey"
  trips ||--o{ trip_expenses : "trip_expenses_trip_id_fkey"
  users ||--o{ trip_expenses : "trip_expenses_user_id_fkey"
  trip_stops ||--o{ trip_reminder_deliveries : "trip_reminder_deliveries_stop_id_fkey"
  places ||--o{ trip_stops : "trip_stops_place_slug_fkey"
  trips ||--o{ trip_stops : "trip_stops_trip_id_fkey"
  cantons ||--o{ trips : "trips_canton_code_fkey"
  provinces ||--o{ trips : "trips_province_slug_fkey"
  users ||--o{ trips : "trips_user_id_fkey"
  cantons ||--o{ user_activity_logs : "user_activity_logs_canton_code_fkey"
  places ||--o{ user_activity_logs : "user_activity_logs_place_slug_fkey"
  provinces ||--o{ user_activity_logs : "user_activity_logs_province_slug_fkey"
  users ||--o{ user_activity_logs : "user_activity_logs_user_id_fkey"
  users ||--o{ user_notifications : "user_notifications_user_id_fkey"
  users ||--o{ user_notifications : "user_notifications_actor_id_fkey"
  users ||--o{ user_preferences : "user_preferences_user_id_fkey"
  users ||--o{ user_stamps : "user_stamps_user_id_fkey"
  cantons ||--o{ users : "users_home_province_slug_home_canton_code_fkey"
  cantons ||--o{ users : "users_home_province_slug_home_canton_code_fkey"
  cantons ||--o{ users : "users_home_province_slug_home_canton_code_fkey"
  cantons ||--o{ users : "users_home_province_slug_home_canton_code_fkey"
  provinces ||--o{ users : "users_home_province_slug_fkey"
  cantons ||--o{ visits : "visits_canton_code_fkey"
  places ||--o{ visits : "visits_place_slug_fkey"
  provinces ||--o{ visits : "visits_province_slug_fkey"
  users ||--o{ visits : "visits_user_id_fkey"
  users ||--o{ year_review_shares : "year_review_shares_user_id_fkey"
```

## Diccionario de datos

Las columnas se listan en el orden de la migraci?n aplicada. `PK` marca clave primaria; `FK` muestra la columna referenciada; `NN` indica que no acepta NULL.

### rutea.account_removals

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | bigint | PK, NN | n/a |
| removed_at | timestamp with time zone | NN | now() |

### rutea.admin_action_logs

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | bigint | PK, NN | n/a |
| actor_user_id | uuid | FK -> users.id | n/a |
| action | text | NN | n/a |
| entity | text | NN | n/a |
| entity_id | text | NN | ''::text |
| metadata | jsonb | NN | '{}'::jsonb |
| created_at | timestamp with time zone | NN | now() |

### rutea.admin_search_analytics

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | bigint | PK, NN | n/a |
| event_type | text | NN | n/a |
| search_term | text | NN | ''::text |
| place_slug | text | FK -> places.slug | n/a |
| created_at | timestamp with time zone | NN | now() |

### rutea.agent_conversations

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| user_id | uuid | FK -> users.id, NN | n/a |
| agent_id | text | NN | n/a |
| title | text | n/a | ? |
| summary | text | n/a | ? |
| context_ref | jsonb | NN | '{}'::jsonb |
| status | text | NN | 'open'::text |
| message_count | integer | NN | 0 |
| created_at | timestamp with time zone | NN | now() |
| updated_at | timestamp with time zone | NN | now() |

### rutea.agent_memories

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| user_id | uuid | FK -> users.id, NN | n/a |
| kind | text | NN | n/a |
| key | text | NN | n/a |
| value | text | NN | n/a |
| source_agent | text | n/a | ? |
| confidence | numeric | NN | 0.80 |
| embedding | jsonb | n/a | ? |
| pinned | boolean | NN | false |
| last_used_at | timestamp with time zone | n/a | ? |
| created_at | timestamp with time zone | NN | now() |
| updated_at | timestamp with time zone | NN | now() |
| deleted_at | timestamp with time zone | n/a | ? |

### rutea.agent_messages

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| conversation_id | uuid | FK -> agent_conversations.id, NN | n/a |
| user_id | uuid | FK -> users.id, NN | n/a |
| role | text | NN | n/a |
| content | text | NN | n/a |
| created_at | timestamp with time zone | NN | now() |
| expires_at | timestamp with time zone | NN | n/a |

### rutea.ai_agent_runs

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | bigint | PK, NN | n/a |
| user_id | uuid | FK -> users.id | n/a |
| agent_slug | text | NN | n/a |
| status | text | NN | n/a |
| duration_ms | integer | NN | n/a |
| created_at | timestamp with time zone | NN | now() |
| specialist_slug | text | n/a | ? |
| purpose | text | n/a | ? |
| model_used | text | n/a | ? |
| prompt_tokens | integer | n/a | ? |
| output_tokens | integer | n/a | ? |
| error_code | text | n/a | ? |

### rutea.auth_challenges

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| user_id | uuid | PK, FK -> users.id, NN | n/a |
| purpose | text | PK, NN | n/a |
| token_hash | text | NN | n/a |
| expires_at | timestamp with time zone | NN | n/a |

### rutea.badges

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| slug | text | PK, NN | n/a |
| name | text | NN | n/a |
| metric | text | NN | n/a |
| threshold | smallint | NN | n/a |

### rutea.business_claims

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| place_slug | text | FK -> places.slug, NN | n/a |
| user_id | uuid | FK -> users.id, NN | n/a |
| business_legal_id | text | NN | n/a |
| contact_note | text | NN | n/a |
| proposed_hours | text | n/a | ? |
| proposed_website | text | n/a | ? |
| status | text | NN | 'pendiente'::text |
| reviewed_by | uuid | FK -> users.id | n/a |
| created_at | timestamp with time zone | NN | now() |
| reviewed_at | timestamp with time zone | n/a | ? |

### rutea.business_profiles

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| user_id | uuid | PK, FK -> users.id, NN | n/a |
| business_name | text | NN | n/a |
| category | text | NN | 'restaurant'::text |
| province_slug | text | FK -> provinces.slug | n/a |
| location_detail | text | n/a | ? |
| legal_id | text | n/a | ? |
| description | text | NN | ''::text |
| hours | text | n/a | ? |
| phone | text | n/a | ? |
| website | text | n/a | ? |
| instagram | text | n/a | ? |
| accessible_7600 | boolean | NN | false |
| pet_friendly | boolean | NN | false |
| created_at | timestamp with time zone | NN | now() |
| updated_at | timestamp with time zone | NN | now() |

### rutea.cantons

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| code | smallint | PK, NN | n/a |
| province_slug | text | FK -> provinces.slug, NN | n/a |
| name | text | NN | n/a |

### rutea.catalog_embeddings

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| document_key | text | PK, NN | n/a |
| document_type | text | NN | n/a |
| content | text | NN | n/a |
| embedding | jsonb | NN | n/a |
| updated_at | timestamp with time zone | NN | now() |

### rutea.community_likes

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| user_id | uuid | FK -> users.id, NN | n/a |
| post_type | text | NN | n/a |
| post_id | uuid | NN | n/a |
| created_at | timestamp with time zone | NN | now() |

### rutea.community_photos

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| user_id | uuid | FK -> users.id, NN | n/a |
| place_slug | text | FK -> places.slug, NN | n/a |
| caption | text | NN | n/a |
| image_url | text | NN | n/a |
| visibility | text | NN | 'private'::text |
| status | text | NN | 'pendiente'::text |
| moderation_note | text | n/a | ? |
| created_at | timestamp with time zone | NN | now() |
| visited_on | date | n/a | CURRENT_DATE |

### rutea.events

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| slug | text | PK, NN | n/a |
| title | text | NN | n/a |
| category | text | NN | n/a |
| province_slug | text | FK -> provinces.slug | n/a |
| canton_code | smallint | FK -> cantons.code | n/a |
| venue | text | NN | n/a |
| address | text | n/a | ? |
| latitude | numeric | n/a | ? |
| longitude | numeric | n/a | ? |
| start_date | date | NN | n/a |
| end_date | date | NN | n/a |
| is_free | boolean | n/a | ? |
| price_notes | text | n/a | ? |
| family_friendly | boolean | NN | true |
| description | text | NN | n/a |
| source_name | text | NN | n/a |
| source_url | text | NN | n/a |
| reviewed_on | date | NN | n/a |

### rutea.exchange_rates

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| fecha | date | PK, NN | n/a |
| compra | numeric | NN | n/a |
| venta | numeric | NN | n/a |
| fetched_at | timestamp with time zone | NN | now() |
| moneda | text | PK, NN | 'USD'::text |
| fuente | text | NN | 'BCCR'::text |

### rutea.external_cache

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| cache_key | text | PK, NN | n/a |
| provider | text | NN | n/a |
| payload | jsonb | NN | n/a |
| fetched_at | timestamp with time zone | NN | now() |
| expires_at | timestamp with time zone | NN | n/a |

### rutea.favorites

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| user_id | uuid | PK, FK -> users.id, NN | n/a |
| place_slug | text | PK, FK -> places.slug, NN | n/a |

### rutea.friendships

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| user_id | uuid | PK, FK -> users.id, NN | n/a |
| friend_id | uuid | PK, FK -> users.id, NN | n/a |
| status | text | NN | 'pending'::text |
| created_at | timestamp with time zone | NN | now() |
| accepted_at | timestamp with time zone | n/a | ? |

### rutea.fuel_prices

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| fecha | date | PK, NN | n/a |
| product_id | text | PK, NN | n/a |
| product_name | text | NN | n/a |
| price_crc | numeric | NN | n/a |
| source | text | NN | 'RECOPE'::text |
| fetched_at | timestamp with time zone | NN | now() |

### rutea.glossary

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| slug | text | PK, NN | n/a |
| province_slug | text | FK -> provinces.slug | n/a |
| expression | text | NN | n/a |
| language | text | NN | n/a |
| usage_notes | text | NN | n/a |
| source_url | text | NN | n/a |
| reviewed_on | date | NN | n/a |

### rutea.google_calendar_connections

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| user_id | uuid | PK, FK -> users.id, NN | n/a |
| refresh_token_ciphertext | text | NN | n/a |
| calendar_id | text | NN | 'primary'::text |
| connected_at | timestamp with time zone | NN | now() |
| updated_at | timestamp with time zone | NN | now() |

### rutea.google_calendar_events

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| stop_id | uuid | PK, FK -> trip_stops.id, NN | n/a |
| trip_id | uuid | FK -> trips.id, NN | n/a |
| user_id | uuid | FK -> users.id, NN | n/a |
| google_event_id | text | NN | n/a |
| updated_at | timestamp with time zone | NN | now() |

### rutea.google_calendar_oauth_states

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| state_hash | text | PK, NN | n/a |
| user_id | uuid | FK -> users.id, NN | n/a |
| expires_at | timestamp with time zone | NN | n/a |

### rutea.insight_feedback

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | bigint | PK, NN | nextval('rutea.insight_feedback_id_seq'::regclass) |
| user_id | uuid | FK -> users.id, NN | n/a |
| insight_id | text | NN | n/a |
| agent_id | text | NN | n/a |
| created_at | timestamp with time zone | NN | now() |

### rutea.integration_logs

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | bigint | PK, NN | n/a |
| api | text | NN | n/a |
| endpoint | text | NN | n/a |
| status | text | NN | n/a |
| ms | integer | NN | n/a |
| fecha | timestamp with time zone | NN | now() |

### rutea.packing_items

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| trip_id | uuid | FK -> trips.id, NN | n/a |
| label | text | NN | n/a |
| category | text | NN | 'general'::text |
| packed | boolean | NN | false |

### rutea.passport_challenges

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| slug | text | PK, NN | n/a |
| title | text | NN | n/a |
| collection | text | NN | n/a |
| metric | text | NN | n/a |
| threshold | smallint | NN | n/a |
| description | text | NN | n/a |

### rutea.passport_visits

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | n/a | ? |
| user_id | uuid | n/a | ? |
| visited_on | date | n/a | ? |
| place_slug | text | n/a | ? |
| canton_code | smallint | n/a | ? |
| province_slug | text | n/a | ? |

### rutea.place_corrections

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| place_slug | text | FK -> places.slug, NN | n/a |
| user_id | uuid | FK -> users.id, NN | n/a |
| field_area | text | NN | n/a |
| details | text | NN | n/a |
| source_url | text | n/a | ? |
| status | text | NN | 'pendiente'::text |
| moderator_note | text | n/a | ? |
| created_at | timestamp with time zone | NN | now() |

### rutea.place_links

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| place_slug | text | PK, FK -> places.slug, NN | n/a |
| kind | text | PK, NN | n/a |
| label | text | NN | n/a |
| url | text | PK, NN | n/a |

### rutea.place_recommendations

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| slug | text | n/a | ? |
| name | text | n/a | ? |
| visitors | integer | n/a | ? |
| favorites | integer | n/a | ? |
| reviews | integer | n/a | ? |
| score | numeric | n/a | ? |

### rutea.places

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| slug | text | PK, NN | n/a |
| province_slug | text | FK -> provinces.slug, NN | n/a |
| name | text | NN | n/a |
| visit_notes | text | NN | n/a |
| reviewed_on | date | NN | n/a |
| canton_code | smallint | FK -> cantons.code | n/a |
| category | text | NN | 'culture'::text |
| vegan_menu | text | n/a | ? |
| cuisine_codes | ARRAY | NN | '{}'::text[] |
| vegetarian_options | boolean | n/a | ? |
| accessibility_features | ARRAY | NN | '{}'::text[] |
| evidence_kind | text | NN | 'editorial'::text |
| subtype | text | n/a | ? |
| latitude | numeric | n/a | ? |
| longitude | numeric | n/a | ? |
| address | text | n/a | ? |
| hours | text | n/a | ? |
| services | ARRAY | NN | '{}'::text[] |
| menu_url | text | n/a | ? |
| menu_preview | jsonb | NN | '[]'::jsonb |
| meat_options | boolean | n/a | ? |
| google_place_id | text | n/a | ? |
| match_status | text | NN | 'revisar'::text |

### rutea.provinces

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| slug | text | PK, NN | n/a |
| name | text | NN | n/a |
| curiosity | text | NN | n/a |
| source_url | text | NN | n/a |
| reviewed_on | date | NN | n/a |

### rutea.push_subscriptions

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | bigint | PK, NN | n/a |
| user_id | uuid | FK -> users.id, NN | n/a |
| endpoint | text | NN | n/a |
| p256dh | text | NN | n/a |
| auth | text | NN | n/a |
| user_agent | text | n/a | ? |
| created_at | timestamp with time zone | NN | now() |

### rutea.review_reports

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| review_id | uuid | PK, FK -> reviews.id, NN | n/a |
| user_id | uuid | PK, FK -> users.id, NN | n/a |
| reason | text | NN | n/a |
| created_at | timestamp with time zone | NN | now() |

### rutea.reviews

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| user_id | uuid | FK -> users.id, NN | n/a |
| place_slug | text | FK -> places.slug, NN | n/a |
| rating | smallint | NN | n/a |
| comment | text | NN | n/a |
| status | text | NN | 'pendiente'::text |
| moderation_note | text | n/a | ? |
| created_at | timestamp with time zone | NN | now() |

### rutea.shared_route_stops

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| route_id | uuid | PK, FK -> shared_routes.id, NN | n/a |
| stop_order | smallint | PK, NN | n/a |
| place_slug | text | FK -> places.slug, NN | n/a |
| note | text | n/a | ? |

### rutea.shared_routes

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| user_id | uuid | FK -> users.id, NN | n/a |
| title | text | NN | n/a |
| province_slug | text | FK -> provinces.slug | n/a |
| theme | text | NN | 'general'::text |
| duration_days | smallint | NN | 1 |
| summary | text | NN | n/a |
| status | text | NN | 'pendiente'::text |
| moderation_note | text | n/a | ? |
| created_at | timestamp with time zone | NN | now() |
| visibility | text | NN | 'public'::text |

### rutea.stamp_definitions

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| slug | text | PK, NN | n/a |
| title | text | NN | n/a |
| description | text | NN | n/a |
| collection | text | NN | n/a |
| rarity | text | NN | n/a |
| shape | text | NN | 'circle'::text |
| tone | text | NN | 'forest'::text |
| is_secret | boolean | NN | false |
| country_code | text | NN | 'CR'::text |
| condition_type | text | NN | n/a |
| condition_key | text | n/a | ? |
| threshold | integer | NN | 1 |

### rutea.trip_expenses

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| trip_id | uuid | FK -> trips.id, NN | n/a |
| user_id | uuid | FK -> users.id, NN | n/a |
| description | text | NN | n/a |
| category | text | NN | n/a |
| amount | numeric | NN | n/a |
| currency | text | NN | 'CRC'::text |
| is_estimate | boolean | NN | false |
| paid_by | text | NN | 'Yo'::text |
| split_between | smallint | NN | 1 |
| created_at | timestamp with time zone | NN | now() |

### rutea.trip_reminder_deliveries

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| stop_id | uuid | PK, FK -> trip_stops.id, NN | n/a |
| reminder_hours | smallint | PK, NN | n/a |
| claimed_at | timestamp with time zone | NN | now() |
| delivered_at | timestamp with time zone | n/a | ? |

### rutea.trip_stops

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| trip_id | uuid | FK -> trips.id, NN | n/a |
| day_number | smallint | NN | n/a |
| stop_order | smallint | NN | n/a |
| place_slug | text | FK -> places.slug | n/a |
| custom_name | text | n/a | ? |
| latitude | numeric | n/a | ? |
| longitude | numeric | n/a | ? |
| estimated_cost_crc | numeric | NN | 0 |
| cost_is_estimate | boolean | NN | true |
| notes | text | n/a | ? |
| visited_in_trip | boolean | NN | false |
| planned_time | time without time zone | NN | '09:00:00'::time without time zone |

### rutea.trips

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| user_id | uuid | FK -> users.id, NN | n/a |
| title | text | NN | n/a |
| province_slug | text | FK -> provinces.slug | n/a |
| canton_code | smallint | FK -> cantons.code | n/a |
| start_date | date | NN | n/a |
| end_date | date | NN | n/a |
| transport_mode | text | NN | 'car'::text |
| budget_crc | numeric | n/a | ? |
| interests | ARRAY | NN | '{}'::text[] |
| travelers_count | smallint | NN | 1 |
| travel_mode_active | boolean | NN | false |
| created_at | timestamp with time zone | NN | now() |

### rutea.user_activity_logs

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| user_id | uuid | FK -> users.id, NN | n/a |
| activity_date | date | NN | n/a |
| activity_hour | smallint | n/a | ? |
| place_slug | text | FK -> places.slug | n/a |
| canton_code | smallint | FK -> cantons.code | n/a |
| province_slug | text | FK -> provinces.slug | n/a |
| country_code | text | NN | 'CR'::text |
| steps | integer | NN | 0 |
| distance_km | numeric | NN | 0 |
| elevation_gain | boolean | NN | false |
| tags | ARRAY | NN | '{}'::text[] |
| weather_condition | text | n/a | ? |
| temperature_c | numeric | n/a | ? |
| transport_mode | text | n/a | ? |
| companions | text | n/a | ? |
| with_pet | boolean | NN | false |
| gps_verified | boolean | NN | false |
| notes | text | n/a | ? |
| created_at | timestamp with time zone | NN | now() |

### rutea.user_notifications

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| user_id | uuid | FK -> users.id, NN | n/a |
| actor_id | uuid | FK -> users.id | n/a |
| category | text | NN | n/a |
| type | text | NN | n/a |
| title | text | NN | n/a |
| body | text | NN | n/a |
| target_type | text | n/a | ? |
| target_id | text | n/a | ? |
| is_read | boolean | NN | false |
| created_at | timestamp with time zone | NN | now() |

### rutea.user_preferences

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| user_id | uuid | PK, FK -> users.id, NN | n/a |
| interests | ARRAY | NN | '{}'::text[] |
| dietary_prefs | ARRAY | NN | '{}'::text[] |
| accessibility_needs | ARRAY | NN | '{}'::text[] |
| travel_style | text | NN | 'balanced'::text |
| allow_personalization | boolean | NN | true |
| passport_visibility | text | NN | 'private'::text |
| updated_at | timestamp with time zone | NN | now() |
| agent_memory_enabled | boolean | n/a | ? |
| agent_memory_consent_at | timestamp with time zone | n/a | ? |
| agent_greeting_enabled | boolean | NN | true |
| agent_history_retention_days | integer | NN | 180 |

### rutea.user_stamps

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| user_id | uuid | PK, FK -> users.id, NN | n/a |
| stamp_slug | text | PK, NN | n/a |
| unlocked_at | timestamp with time zone | NN | now() |
| verification_method | text | NN | 'auto'::text |
| evidence_note | text | n/a | ? |

### rutea.users

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| email | text | NN | n/a |
| password_hash | text | n/a | ? |
| display_name | text | NN | n/a |
| role | text | NN | 'traveler'::text |
| home_province_slug | text | FK -> provinces.slug | n/a |
| home_canton_code | smallint | FK -> cantons.code | n/a |
| terms_version | text | n/a | ? |
| terms_accepted_at | timestamp with time zone | n/a | ? |
| email_verified_at | timestamp with time zone | n/a | ? |
| credential_version | integer | NN | 0 |
| google_sub | text | n/a | ? |
| auth_provider | text | NN | 'password'::text |
| avatar_url | text | n/a | ? |
| banner_url | text | n/a | ? |
| banner_caption | text | n/a | ? |
| bio | text | n/a | ? |

### rutea.visits

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| id | uuid | PK, NN | gen_random_uuid() |
| user_id | uuid | FK -> users.id, NN | n/a |
| place_slug | text | FK -> places.slug | n/a |
| canton_code | smallint | FK -> cantons.code | n/a |
| province_slug | text | FK -> provinces.slug | n/a |
| visited_on | date | NN | n/a |

### rutea.year_review_shares

| Columna | Tipo SQL | Restriccion | Valor por defecto |
|---|---|---|---|
| user_id | uuid | PK, FK -> users.id, NN | n/a |
| review_year | smallint | PK, NN | n/a |
| visibility | text | NN | 'private'::text |
| updated_at | timestamp with time zone | NN | now() |
