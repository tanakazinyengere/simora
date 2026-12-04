Simora Backend .md

SIMORA
Backend Architecture & Database Implementation Specification
Organisation: Simora Labs Product: SIMORA — Satellite Intelligence for Mining Operations, Risks and Analytics Document: Backend Architecture & Database Implementation Status: Approved implementation specification Priority: Hackathon MVP, production-extensible Primary geography: Zimbabwe Initial demonstration sites: Filabusi and Gwanda
 
⸻
 
1. IMPLEMENTATION OBJECTIVE
Build the complete backend infrastructure for SIMORA.
The backend must support:
	•	Multi-organisation accounts.
	•	Mining company registration.
	•	Mining licence submissions and verification.
	•	Mine registration and geographic boundaries.
	•	Subscription-based access.
	•	Satellite observation management.
	•	Geospatial processing jobs.
	•	Historical environmental data.
	•	Mining risk assessments.
	•	Geographic intelligence.
	•	AI-assisted analysis through CAIMEX.
	•	Multilingual alerts.
	•	PDF report generation.
	•	Secure document storage.
	•	Audit trails.
	•	Role-based access.
	•	Future WhatsApp and SMS notifications.
The system must support multiple mining companies without exposing one company’s information to another.
Architecture principle: One central database, independently operating services, shared data contracts and strict organisation-level isolation.
2. APPROVED TECHNOLOGY STACK
￼
Do not introduce Redis, Kafka, Kubernetes, Elasticsearch or microservice orchestration for the initial implementation.
3. PROJECT DIRECTORY STRUCTURE
Create the backend in the existing SIMORA repository.
Do not overwrite or recreate existing working frontend infrastructure.
Recommended structure:
simora/
│
├── frontend/
│
├── backend/
│   │
│   ├── app/
│   │   ├── main.py
│   │   ├── config.py
│   │   ├── dependencies.py
│   │   │
│   │   ├── api/
│   │   │   ├── router.py
│   │   │   └── v1/
│   │   │       ├── organisations.py
│   │   │       ├── users.py
│   │   │       ├── mines.py
│   │   │       ├── licences.py
│   │   │       ├── subscriptions.py
│   │   │       ├── monitoring.py
│   │   │       ├── satellite.py
│   │   │       ├── indicators.py
│   │   │       ├── assessments.py
│   │   │       ├── reports.py
│   │   │       └── ai.py
│   │   │
│   │   ├── core/
│   │   │   ├── security.py
│   │   │   ├── permissions.py
│   │   │   ├── exceptions.py
│   │   │   └── logging.py
│   │   │
│   │   ├── services/
│   │   │   ├── organisation_service.py
│   │   │   ├── mine_service.py
│   │   │   ├── licence_service.py
│   │   │   ├── subscription_service.py
│   │   │   ├── monitoring_service.py
│   │   │   └── report_service.py
│   │   │
│   │   ├── database/
│   │   │   ├── client.py
│   │   │   └── repositories/
│   │   │
│   │   └── schemas/
│   │       ├── organisation.py
│   │       ├── mine.py
│   │       ├── satellite.py
│   │       ├── assessment.py
│   │       └── report.py
│   │
│   ├── worker/
│   │   ├── main.py
│   │   ├── scheduler.py
│   │   ├── queue.py
│   │   ├── job_executor.py
│   │   └── handlers/
│   │
│   ├── satellite/
│   │   ├── catalogues/
│   │   ├── discovery.py
│   │   ├── retrieval.py
│   │   ├── quality.py
│   │   ├── sentinel1.py
│   │   ├── sentinel2.py
│   │   └── rainfall.py
│   │
│   ├── geospatial/
│   │   ├── geometry.py
│   │   ├── raster.py
│   │   ├── indices.py
│   │   ├── masking.py
│   │   ├── zonal_statistics.py
│   │   └── change_detection.py
│   │
│   ├── intelligence/
│   │   ├── engine.py
│   │   ├── rules.py
│   │   ├── scoring.py
│   │   ├── baselines.py
│   │   ├── evidence.py
│   │   └── confidence.py
│   │
│   ├── ai/
│   │   ├── caimex_client.py
│   │   ├── model_router.py
│   │   ├── prompts.py
│   │   ├── translation.py
│   │   ├── ask_simora.py
│   │   └── structured_output.py
│   │
│   ├── storage/
│   │   ├── documents.py
│   │   ├── raster_assets.py
│   │   └── generated_reports.py
│   │
│   ├── tests/
│   │
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
│
├── supabase/
│   ├── migrations/
│   ├── tests/
│   ├── seed.sql
│   └── config.toml
│
├── docs/
│
└── README.md
The above is the target logical structure. Adapt it to the existing repository rather than duplicating existing modules.
4. DATABASE ARCHITECTURE
Use Supabase PostgreSQL as the central source of truth.
Enable:
	•	PostGIS.
	•	pgcrypto, if needed for UUID generation.
	•	pgTAP for database testing.
Install PostGIS into the extensions schema.
CREATE EXTENSION IF NOT EXISTS postgis
WITH SCHEMA extensions;
Keep application tables in public.
Use the following database domains.
4.1 Identity and organisation
	•	profiles
	•	organisations
	•	organisation_members
	•	organisation_invitations
4.2 Mining registration
	•	mines
	•	mine_licences
	•	mine_documents
	•	monitoring_zones
4.3 Subscriptions
	•	subscription_plans
	•	organisation_subscriptions
	•	subscription_events
4.4 Satellite infrastructure
	•	data_sources
	•	satellite_collections
	•	satellite_observations
	•	processing_jobs
	•	raster_assets
4.5 Intelligence
	•	processed_indicators
	•	historical_baselines
	•	environmental_observations
	•	risk_assessments
	•	risk_evidence
4.6 AI and reporting
	•	ai_conversations
	•	ai_messages
	•	generated_reports
	•	report_templates
4.7 Security and audit
	•	audit_logs
	•	notification_preferences
	•	notifications
Every organisation-owned table must have an organisation_id column.
Every mine-specific table must also have a mine_id column where applicable.
Use UUID primary keys.
Use UTC timestamps for system events.
5. DATABASE SCHEMA
Implement the following schema using versioned Supabase SQL migrations.
5.1 Profiles
Stores application user information.
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id)
        ON DELETE CASCADE,

    full_name TEXT NOT NULL,
    phone TEXT,
    preferred_language TEXT NOT NULL DEFAULT 'en',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Supported language codes:
	•	en: English
	•	sn: Shona
	•	nd: isiNdebele
Create a trigger or controlled application workflow to create profiles when users register.
5.2 Organisations
CREATE TABLE public.organisations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name TEXT NOT NULL,
    registration_number TEXT,
    organisation_type TEXT NOT NULL,

    country_code TEXT NOT NULL DEFAULT 'ZW',

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'active',
            'suspended',
            'rejected'
        )),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Organisation types:
	•	small_scale_mining
	•	medium_scale_mining
	•	large_scale_mining
	•	mining_contractor
	•	government
	•	regulatory
	•	other
Do not allow users to assign themselves verified or active organisation status.
5.3 Organisation membership
CREATE TABLE public.organisation_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id)
        ON DELETE CASCADE,

    user_id UUID NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    role TEXT NOT NULL DEFAULT 'viewer'
        CHECK (role IN (
            'owner',
            'admin',
            'operations_manager',
            'ehs_officer',
            'analyst',
            'viewer'
        )),

    status TEXT NOT NULL DEFAULT 'active'
        CHECK (status IN (
            'invited',
            'active',
            'suspended'
        )),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (organisation_id, user_id)
);
A user can belong to multiple organisations.
All permissions must be evaluated against the current organisation membership.
Do not assume one user equals one mining company.
5.4 Mines
CREATE TABLE public.mines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    name TEXT NOT NULL,
    mine_code TEXT,

    mineral_type TEXT,
    mining_method TEXT,

    province TEXT,
    district TEXT,
    locality TEXT,

    boundary extensions.geometry(MULTIPOLYGON, 4326)
        NOT NULL,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'active',
            'suspended',
            'rejected'
        )),

    verification_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (verification_status IN (
            'pending',
            'under_review',
            'approved',
            'rejected',
            'expired'
        )),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Add spatial and organisation indexes:
CREATE INDEX mines_boundary_gix
ON public.mines
USING GIST (boundary);

CREATE INDEX mines_organisation_idx
ON public.mines (organisation_id);

CREATE INDEX mines_status_idx
ON public.mines (status);
Use EPSG:4326 for stored geographic boundaries and GeoJSON exchange.
Perform metric calculations using an appropriate projected coordinate system or geography calculations. Do not calculate mine area by treating longitude/latitude degrees as metres.
5.5 Mining licences
CREATE TABLE public.mine_licences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    mine_id UUID NOT NULL
        REFERENCES public.mines(id)
        ON DELETE CASCADE,

    licence_number TEXT NOT NULL,

    issuing_authority TEXT,
    licence_type TEXT,

    issue_date DATE,
    expiry_date DATE,

    document_path TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'under_review',
            'approved',
            'rejected',
            'expired'
        )),

    reviewer_id UUID REFERENCES auth.users(id),
    reviewed_at TIMESTAMPTZ,
    rejection_reason TEXT,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Licence verification must be a separate process from ordinary user registration.
A user submitting a licence does not automatically obtain mine access.
Only an authorised reviewer can approve or reject submissions.
5.6 Monitoring zones
CREATE TABLE public.monitoring_zones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    mine_id UUID NOT NULL
        REFERENCES public.mines(id)
        ON DELETE CASCADE,

    name TEXT NOT NULL,

    zone_type TEXT NOT NULL
        CHECK (zone_type IN (
            'pit',
            'shaft',
            'tailings',
            'waste_dump',
            'river',
            'processing_area',
            'vegetation',
            'general'
        )),

    boundary extensions.geometry(MULTIPOLYGON, 4326)
        NOT NULL,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Create a GiST index on the boundary.
Monitoring zones allow SIMORA to calculate risk separately for different operational areas.
Do not treat an entire mine as one homogeneous risk area.
5.7 Subscription plans
CREATE TABLE public.subscription_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,

    billing_interval TEXT NOT NULL
        CHECK (billing_interval IN (
            'monthly',
            'annual'
        )),

    price NUMERIC(12,2) NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',

    limits JSONB NOT NULL DEFAULT '{}',
    features JSONB NOT NULL DEFAULT '{}',

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
The initial commercial structure must support:
	•	Small mining operations.
	•	Larger mining operations.
	•	Monthly billing.
	•	Annual billing.
Plan features should be configurable rather than hardcoded throughout the application.
Example entitlements:
{
  "max_mines": 1,
  "max_users": 3,
  "historical_data_months": 12,
  "advanced_indicators": false,
  "ai_assistant": true,
  "pdf_reports": true,
  "priority_processing": false
}
These are example entitlement values, not final pricing decisions.
5.8 Organisation subscriptions
CREATE TABLE public.organisation_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    plan_id UUID NOT NULL
        REFERENCES public.subscription_plans(id),

    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN (
            'pending',
            'active',
            'past_due',
            'cancelled',
            'expired'
        )),

    provider TEXT,
    provider_subscription_id TEXT,

    billing_period_start TIMESTAMPTZ,
    billing_period_end TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Payment-provider integration must be isolated from the subscription entitlement system.
Do not grant access because a frontend payment-success screen says payment succeeded.
Only a verified server-side payment event or authorised administrative action can activate a subscription.
5.9 Data sources
CREATE TABLE public.data_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    name TEXT NOT NULL,
    provider TEXT NOT NULL,

    source_type TEXT NOT NULL,

    endpoint TEXT,
    licence TEXT,

    attribution TEXT,
    documentation_url TEXT,

    is_active BOOLEAN NOT NULL DEFAULT TRUE,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Register:
	•	Copernicus Data Space.
	•	Earth Search.
	•	CHIRPS.
	•	NASA GPM.
	•	OpenStreetMap.
	•	WAPHA.
Store licensing and attribution information.
5.10 Satellite collections
CREATE TABLE public.satellite_collections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    data_source_id UUID NOT NULL
        REFERENCES public.data_sources(id),

    collection_code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,

    satellite TEXT,
    instrument TEXT,

    metadata JSONB NOT NULL DEFAULT '{}',

    is_active BOOLEAN NOT NULL DEFAULT TRUE
);
5.11 Satellite observations
CREATE TABLE public.satellite_observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    mine_id UUID NOT NULL
        REFERENCES public.mines(id),

    collection_id UUID NOT NULL
        REFERENCES public.satellite_collections(id),

    external_item_id TEXT NOT NULL,

    observation_time TIMESTAMPTZ NOT NULL,

    footprint extensions.geometry(MULTIPOLYGON, 4326),

    cloud_cover NUMERIC(5,2),

    asset_metadata JSONB NOT NULL DEFAULT '{}',

    quality_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (quality_status IN (
            'pending',
            'usable',
            'partially_usable',
            'unusable'
        )),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    UNIQUE (
        mine_id,
        collection_id,
        external_item_id
    )
);
Record source observation identifiers exactly as supplied by the satellite catalogue.
Never create fabricated observation identifiers.
5.12 Processing jobs
CREATE TABLE public.processing_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    mine_id UUID NOT NULL
        REFERENCES public.mines(id),

    job_type TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'queued'
        CHECK (status IN (
            'queued',
            'running',
            'completed',
            'failed',
            'insufficient_data',
            'cancelled'
        )),

    priority INTEGER NOT NULL DEFAULT 5,

    parameters JSONB NOT NULL DEFAULT '{}',

    attempts INTEGER NOT NULL DEFAULT 0,
    max_attempts INTEGER NOT NULL DEFAULT 3,

    locked_by TEXT,
    locked_until TIMESTAMPTZ,

    started_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,

    error_message TEXT,
    result_metadata JSONB NOT NULL DEFAULT '{}',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Indexes:
CREATE INDEX processing_jobs_queue_idx
ON public.processing_jobs (
    status,
    priority,
    created_at
);

CREATE INDEX processing_jobs_mine_idx
ON public.processing_jobs (mine_id);
The queue must support atomic job claiming and expired-lock recovery.
5.13 Raster assets
CREATE TABLE public.raster_assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    mine_id UUID NOT NULL
        REFERENCES public.mines(id),

    observation_id UUID
        REFERENCES public.satellite_observations(id),

    job_id UUID
        REFERENCES public.processing_jobs(id),

    asset_type TEXT NOT NULL,

    storage_bucket TEXT NOT NULL,
    storage_path TEXT NOT NULL,

    media_type TEXT,

    spatial_resolution NUMERIC,
    crs TEXT,

    metadata JSONB NOT NULL DEFAULT '{}',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Do not store large raster binaries directly in PostgreSQL.
Store the file in object storage and retain its path and metadata.
5.14 Processed indicators
CREATE TABLE public.processed_indicators (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    mine_id UUID NOT NULL
        REFERENCES public.mines(id),

    zone_id UUID
        REFERENCES public.monitoring_zones(id),

    observation_id UUID
        REFERENCES public.satellite_observations(id),

    indicator_code TEXT NOT NULL,

    observation_time TIMESTAMPTZ NOT NULL,

    mean_value NUMERIC,
    median_value NUMERIC,
    min_value NUMERIC,
    max_value NUMERIC,

    valid_pixel_percentage NUMERIC(5,2),

    statistics JSONB NOT NULL DEFAULT '{}',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Initial indicator codes:
	•	NDVI.
	•	NDWI.
	•	NDMI.
	•	SAR_BACKSCATTER.
	•	RAINFALL_DAILY.
	•	RAINFALL_5DAY.
	•	RAINFALL_MONTHLY.
Keep units and calculation methodology in the metadata.
A missing indicator must remain missing. Do not substitute zero.
5.15 Historical baselines
CREATE TABLE public.historical_baselines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    mine_id UUID NOT NULL
        REFERENCES public.mines(id),

    zone_id UUID
        REFERENCES public.monitoring_zones(id),

    indicator_code TEXT NOT NULL,

    baseline_start DATE NOT NULL,
    baseline_end DATE NOT NULL,

    mean_value NUMERIC,
    median_value NUMERIC,
    std_deviation NUMERIC,

    sample_count INTEGER NOT NULL DEFAULT 0,

    methodology JSONB NOT NULL DEFAULT '{}',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Do not generate statistically unreliable baselines from insufficient observations.
Store baseline sample count and methodology.
5.16 Environmental observations
CREATE TABLE public.environmental_observations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    mine_id UUID NOT NULL
        REFERENCES public.mines(id),

    zone_id UUID
        REFERENCES public.monitoring_zones(id),

    source_id UUID
        REFERENCES public.data_sources(id),

    indicator_code TEXT NOT NULL,

    observation_time TIMESTAMPTZ NOT NULL,

    value NUMERIC NOT NULL,
    unit TEXT NOT NULL,

    metadata JSONB NOT NULL DEFAULT '{}',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
5.17 Risk assessments
CREATE TABLE public.risk_assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    mine_id UUID NOT NULL
        REFERENCES public.mines(id),

    zone_id UUID
        REFERENCES public.monitoring_zones(id),

    assessment_type TEXT NOT NULL,

    severity TEXT NOT NULL
        CHECK (severity IN (
            'normal',
            'attention',
            'elevated',
            'high',
            'insufficient_data'
        )),

    risk_score NUMERIC(6,2),

    confidence TEXT NOT NULL
        CHECK (confidence IN (
            'low',
            'medium',
            'high',
            'not_assessed'
        )),

    summary TEXT NOT NULL,

    recommended_action TEXT,

    assessment_time TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    source_data JSONB NOT NULL DEFAULT '{}',

    methodology_version TEXT NOT NULL,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
The risk assessment engine, not the AI model, determines the severity.
5.18 Risk evidence
CREATE TABLE public.risk_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    assessment_id UUID NOT NULL
        REFERENCES public.risk_assessments(id)
        ON DELETE CASCADE,

    indicator_id UUID
        REFERENCES public.processed_indicators(id),

    environmental_observation_id UUID
        REFERENCES public.environmental_observations(id),

    evidence_type TEXT NOT NULL,

    observed_value NUMERIC,
    reference_value NUMERIC,

    change_value NUMERIC,

    explanation TEXT NOT NULL,

    metadata JSONB NOT NULL DEFAULT '{}',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Each assessment must be traceable to its underlying evidence.
5.19 AI conversations
CREATE TABLE public.ai_conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    mine_id UUID
        REFERENCES public.mines(id),

    user_id UUID NOT NULL
        REFERENCES auth.users(id),

    title TEXT,

    context_type TEXT NOT NULL DEFAULT 'general',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
5.20 AI messages
CREATE TABLE public.ai_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    conversation_id UUID NOT NULL
        REFERENCES public.ai_conversations(id)
        ON DELETE CASCADE,

    role TEXT NOT NULL
        CHECK (role IN (
            'user',
            'assistant',
            'system'
        )),

    content TEXT NOT NULL,

    model_identifier TEXT,
    provider TEXT,

    context_references JSONB NOT NULL DEFAULT '[]',

    usage_metadata JSONB NOT NULL DEFAULT '{}',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
Store which SIMORA records were used to answer a question.
Do not store hidden system prompts in user-readable conversation messages.
5.21 Generated reports
CREATE TABLE public.generated_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organisation_id UUID NOT NULL
        REFERENCES public.organisations(id),

    mine_id UUID NOT NULL
        REFERENCES public.mines(id),

    requested_by UUID NOT NULL
        REFERENCES auth.users(id),

    report_type TEXT NOT NULL,

    status TEXT NOT NULL DEFAULT 'queued',

    storage_path TEXT,

    parameters JSONB NOT NULL DEFAULT '{}',

    generated_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
6. ORGANISATION-LEVEL SECURITY
Security must be enforced by PostgreSQL, not merely by hiding frontend components.
Every organisation-owned table must have Row Level Security enabled.
Supabase’s current security guidance recommends explicit grants, per-operation policies, indexes for policy lookups and database tests for allowed and denied operations.
Reference: https://supabase.com/docs/guides/database/postgres/row-level-security
6.1 Membership helper
Implement a database helper to establish whether the current authenticated user belongs to an organisation.
CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.is_org_member(
    target_org UUID
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.organisation_members m
        WHERE m.organisation_id = target_org
          AND m.user_id = (SELECT auth.uid())
          AND m.status = 'active'
    );
$$;

REVOKE ALL ON FUNCTION private.is_org_member(UUID)
FROM PUBLIC;

GRANT USAGE ON SCHEMA private TO authenticated;

GRANT EXECUTE ON FUNCTION private.is_org_member(UUID)
TO authenticated;
The function must have a controlled owner and only perform the intended membership lookup.
6.2 Mine access helper
Implement:
CREATE OR REPLACE FUNCTION private.can_access_mine(
    target_mine UUID
)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.mines m
        JOIN public.organisation_members om
          ON om.organisation_id = m.organisation_id
        JOIN public.organisations o
          ON o.id = m.organisation_id
        WHERE m.id = target_mine
          AND om.user_id = (SELECT auth.uid())
          AND om.status = 'active'
          AND o.status = 'active'
          AND m.status = 'active'
          AND m.verification_status = 'approved'
    );
$$;
Grant execution to authenticated users only.
Important: Subscription entitlement checks must also be applied before allowing paid intelligence features.
6.3 RLS policy pattern
For organisation-owned records:
ALTER TABLE public.mines
ENABLE ROW LEVEL SECURITY;

CREATE POLICY "organisation members read mines"
ON public.mines
FOR SELECT
TO authenticated
USING (
    (SELECT private.is_org_member(organisation_id))
);
Apply appropriate policies to:
	•	Organisations.
	•	Organisation members.
	•	Mines.
	•	Monitoring zones.
	•	Satellite observations.
	•	Processing jobs.
	•	Processed indicators.
	•	Risk assessments.
	•	Risk evidence.
	•	Conversations.
	•	Reports.
Use separate SELECT, INSERT, UPDATE and DELETE policies.
Do not give all authenticated users unrestricted access to organisation records.
For user profiles, users can read and update their own profile. Organisation administrators must not automatically gain permission to modify another user’s authentication credentials.
6.4 Service-level access
The satellite worker and trusted backend services require privileged database access.
Use a server-only Supabase secret key or a restricted database connection.
Never expose:
	•	Supabase secret keys.
	•	Service role credentials.
	•	CAIMEX API credentials.
	•	Satellite provider credentials.
Do not place privileged credentials in Vite environment variables prefixed with VITE_.
Never send a user’s JWT to a background worker and then silently replace the user’s permissions with unrestricted service access.
The worker must only execute authorised queued jobs and validate their organisation and mine associations.
7. MINE VERIFICATION WORKFLOW
Implement the following state machine:
ORGANISATION REGISTRATION
          |
          v
ORGANISATION PENDING
          |
          v
ORGANISATION APPROVED
          |
          v
SUBSCRIPTION ACTIVATED
          |
          v
ADD MINE
          |
          v
SUBMIT MINE BOUNDARY
          |
          v
SUBMIT MINING LICENCE
          |
          v
LICENCE UNDER REVIEW
       /       \
      /         \
  REJECTED     APPROVED
                  |
                  v
          MINE ACTIVATED
                  |
                  v
        MONITORING ENABLED
A mine must not become available for paid monitoring until verification is approved.
An organisation can register without having a verified mine.
An organisation can have multiple mines.
Every mine must have its own verification record.
Allow administrators to suspend a mine without suspending the entire organisation.
8. BACKGROUND JOB QUEUE
The background worker must use PostgreSQL as the initial queue.
Do not add a separate queue server for the MVP.
8.1 Job lifecycle
QUEUED
   |
   v
CLAIMED
   |
   v
RUNNING
   |
   +------> COMPLETED
   |
   +------> INSUFFICIENT DATA
   |
   +------> FAILED
8.2 Atomic job claiming
Implement an atomic SQL function using FOR UPDATE SKIP LOCKED.
The worker must:
	0.	Find the highest-priority available job.
	0.	Lock the row.
	0.	Set its status to running.
	0.	Assign a worker identifier.
	0.	Set a lock expiration.
	0.	Increment attempts.
	0.	Return the job.
Example SQL logic:
WITH next_job AS (
    SELECT id
    FROM public.processing_jobs
    WHERE status = 'queued'
       OR (
           status = 'running'
           AND locked_until < NOW()
       )
    ORDER BY priority ASC, created_at ASC
    FOR UPDATE SKIP LOCKED
    LIMIT 1
)
UPDATE public.processing_jobs j
SET
    status = 'running',
    locked_by = 'worker',
    locked_until = NOW() + INTERVAL '10 minutes',
    started_at = COALESCE(started_at, NOW()),
    attempts = attempts + 1
FROM next_job
WHERE j.id = next_job.id
RETURNING j.*;
Implement this in a controlled database function, not as a series of independent application queries.
Add a heartbeat mechanism to extend the lock for long-running processing jobs.
Add a maximum retry limit.
Jobs exceeding the retry limit must enter failed status and retain their error information.
Make processing idempotent. Reprocessing the same satellite observation must not create duplicate indicator records.
9. API ARCHITECTURE
Use FastAPI with versioned endpoints.
Base path:
/api/v1
9.1 Authentication
All private endpoints require an authenticated Supabase user.
The API must validate the access token and retrieve the authenticated identity.
Use Supabase Auth as the authentication authority.
Do not implement a second independent password database.
9.2 Organisation endpoints
POST   /organisations
GET    /organisations
GET    /organisations/{id}
PATCH  /organisations/{id}
POST   /organisations/{id}/members
DELETE /organisations/{id}/members/{member_id}
9.3 Mine endpoints
POST   /mines
GET    /mines
GET    /mines/{mine_id}
PATCH  /mines/{mine_id}
DELETE /mines/{mine_id}
9.4 Licence endpoints
POST   /mines/{mine_id}/licences
GET    /mines/{mine_id}/licences
GET    /licences/{licence_id}
POST   /licences/{licence_id}/review
Review operations require an authorised reviewer.
9.5 Monitoring endpoints
GET /mines/{mine_id}/overview

GET /mines/{mine_id}/zones

GET /mines/{mine_id}/observations

GET /mines/{mine_id}/indicators

GET /mines/{mine_id}/assessments

GET /mines/{mine_id}/history
9.6 Processing endpoints
POST /mines/{mine_id}/processing

GET  /processing/{job_id}

GET  /mines/{mine_id}/processing
Processing requests must be authorised, rate-limited and deduplicated.
9.7 AI endpoints
POST /ai/ask

GET  /ai/conversations

GET  /ai/conversations/{conversation_id}

POST /ai/conversations/{conversation_id}/messages
9.8 Reports
POST /mines/{mine_id}/reports

GET  /reports

GET  /reports/{report_id}

GET  /reports/{report_id}/download
All report downloads must validate organisation membership and mine permissions before generating a short-lived signed URL.
10. API RESPONSE CONTRACTS
Use consistent JSON responses.
Example mine overview:
{
  "mine": {
    "id": "uuid",
    "name": "Filabusi Demonstration Mine",
    "verification_status": "approved"
  },
  "monitoring": {
    "status": "active",
    "last_observation": "2026-12-03T08:30:00Z",
    "data_freshness": "available"
  },
  "summary": {
    "severity": "attention",
    "confidence": "medium",
    "active_assessments": 2
  },
  "data_quality": {
    "usable_coverage": 92.5,
    "missing_indicators": []
  }
}
This is an illustrative response contract, not actual mine intelligence.
Example processing job:
{
  "job_id": "uuid",
  "mine_id": "uuid",
  "status": "processing",
  "stage": "sentinel2_analysis",
  "progress": null,
  "created_at": "2026-12-03T08:00:00Z"
}
Only return progress percentages if the worker can actually calculate them.
Example assessment:
{
  "assessment_id": "uuid",
  "severity": "elevated",
  "confidence": "medium",
  "summary": "An unusual increase in surface water indicators was detected.",
  "evidence": [
    {
      "indicator": "NDWI",
      "change": 0.12,
      "observation_date": "2026-12-03"
    }
  ],
  "recommended_action": "Arrange an on-site drainage inspection.",
  "observation_date": "2026-12-03",
  "limitations": [
    "Satellite imagery does not establish underground stability."
  ]
}
Never generate example responses and accidentally expose them as actual production data.
11. INTELLIGENCE SERVICE CONTRACT
The intelligence engine receives structured processed observations.
It must not retrieve satellite imagery itself.
Input:
{
  "mine_id": "uuid",
  "zone_id": "uuid",
  "observation_date": "2026-12-03",
  "indicators": {
    "ndvi": {
      "current": 0.42,
      "baseline": 0.61
    },
    "ndwi": {
      "current": 0.31,
      "baseline": 0.14
    },
    "rainfall_5day_mm": 72
  },
  "data_quality": {
    "valid_pixel_percentage": 91,
    "cloud_cover": 8
  }
}
The values above are illustrative only.
Output:
{
  "severity": "elevated",
  "confidence": "medium",
  "evidence": [],
  "recommended_action": "Inspect drainage and surface water accumulation.",
  "insufficient_data": false,
  "methodology_version": "1.0"
}
The assessment must be reproducible from its stored evidence and methodology version.
12. CAIMEX BACKEND INTEGRATION
Build a dedicated CAIMEX client.
All model requests must go through CAIMEX.
Implement:
	•	API authentication.
	•	Model selection.
	•	Request timeout.
	•	Retry handling.
	•	Structured output validation.
	•	Usage tracking.
	•	Error logging.
	•	Prompt versioning.
Do not assume an OpenAI-compatible endpoint until the actual CAIMEX documentation confirms it.
Keep model identifiers configurable.
The AI service should support three initial task types:
A. Risk explanation
Converts already calculated risk evidence into understandable explanations.
B. Ask SIMORA
Answers questions using retrieved SIMORA database records.
C. Document generation
Uses approved mine information, assessments and user-uploaded templates to produce reports.
For document generation, create a background job when processing takes too long.
AI must not:
	•	Invent missing satellite readings.
	•	Alter calculated indicator values.
	•	Independently determine mine safety.
	•	Override assessment severity.
	•	Claim that a mine is safe based on missing data.
	•	Reveal another organisation’s information.
13. DOCUMENT MANAGEMENT
Use private Supabase Storage buckets.
Create:
mine-licences
mine-documents
satellite-products
generated-reports
Storage rules:
	•	Licence files are private.
	•	Uploaded operational documents are private.
	•	Generated reports are private.
	•	Raster products are private unless a specific public demonstration layer is intentionally approved.
Store paths in the database.
Use short-lived signed URLs for authorised downloads.
Validate file type, file size and user permissions.
Never trust a filename extension alone.
14. SUBSCRIPTION AND ENTITLEMENT SERVICE
Separate payment processing from access control.
The subscription service must determine whether an organisation is entitled to:
	•	Add mines.
	•	Monitor mines.
	•	Access historical observations.
	•	Use advanced indicators.
	•	Generate reports.
	•	Use AI features.
	•	Add additional organisation members.
Implement one entitlement service:
check_entitlement(
    organisation_id,
    feature_code
)
It must check:
	0.	Organisation status.
	0.	Subscription status.
	0.	Billing period.
	0.	Plan features.
	0.	Usage limits.
The frontend may display subscription information, but backend authorization is authoritative.
Do not hardcode pricing or plan limits into individual API endpoints.
15. AUDIT LOGGING
Implement an audit log for important actions.
Record:
	•	User ID.
	•	Organisation ID.
	•	Mine ID where applicable.
	•	Action.
	•	Resource type.
	•	Resource ID.
	•	Timestamp.
	•	Relevant metadata.
	•	Request correlation ID.
Important events include:
	•	Licence submission.
	•	Licence approval.
	•	Mine activation.
	•	Mine suspension.
	•	Organisation membership changes.
	•	Subscription changes.
	•	Report generation.
	•	AI document creation.
	•	Data exports.
Audit records must not be editable by ordinary users.
Avoid logging passwords, tokens, private documents or sensitive API credentials.
16. TESTING REQUIREMENTS
Use Pytest for application services.
Use pgTAP for database policies.
Create automated tests for:
Authentication
	•	Unauthenticated requests are rejected.
	•	Expired tokens are rejected.
	•	Invalid tokens are rejected.
Organisation isolation
	•	Organisation A cannot read Organisation B’s mines.
	•	Organisation A cannot access Organisation B’s satellite observations.
	•	Organisation A cannot download Organisation B’s reports.
Mine verification
	•	Pending mines cannot receive production monitoring.
	•	Rejected licences do not activate mines.
	•	Suspended mines lose monitoring access.
Processing
	•	Duplicate jobs are handled safely.
	•	Failed jobs can retry.
	•	Expired locks are recoverable.
	•	Completed jobs are not executed repeatedly.
Intelligence
	•	Missing observations return insufficient data.
	•	Invalid pixels are excluded.
	•	Assessment evidence is retained.
	•	Severity is not generated by the AI.
Subscription
	•	Expired subscriptions cannot access paid features.
	•	Cancelled subscriptions follow the configured access policy.
	•	Annual and monthly plans are supported.
	•	Usage limits are enforced server-side.
Run:
supabase test db
Do not consider database security complete until both permitted and denied access cases pass.
17. ENVIRONMENT CONFIGURATION
Create .env.example.
Required configuration:
APP_ENV=development

SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_SECRET_KEY=

SUPABASE_DB_URL=

CAIMEX_API_KEY=
CAIMEX_BASE_URL=
CAIMEX_DEFAULT_MODEL=

COPERNICUS_CLIENT_ID=
COPERNICUS_CLIENT_SECRET=

STORAGE_BUCKET_SATELLITE=satellite-products
STORAGE_BUCKET_REPORTS=generated-reports

WORKER_ID=simora-worker-01

LOG_LEVEL=INFO
Only configure credentials that are actually needed by the selected access method.
Never commit .env files.
Never use the Supabase secret key in frontend code.
18. DEPLOYMENT ARCHITECTURE
For the initial implementation, use three independently deployable components:
Component A — Existing frontend
Continues to communicate with the authenticated backend.
Component B — FastAPI backend
Handles:
	•	Application requests.
	•	User authorization.
	•	Organisation management.
	•	Mine management.
	•	Intelligence retrieval.
	•	CAIMEX orchestration.
	•	Report requests.
Component C — Python worker
Handles:
	•	Satellite catalogue searches.
	•	Satellite retrieval.
	•	Raster processing.
	•	Indicator calculations.
	•	Historical comparisons.
	•	Risk assessment execution.
	•	Report generation.
Supabase hosts the database, authentication and storage.
Do not require a separate deployment platform for every Python module.
The API and worker can initially run in the same container image using different entrypoints.
19. IMPLEMENTATION ORDER
Claude must execute the work in this order.
Phase 1 — Repository inspection
Inspect the existing SIMORA frontend and Supabase configuration.
Identify:
	•	Existing tables.
	•	Existing authentication.
	•	Existing database migrations.
	•	Existing environment variables.
	•	Existing storage buckets.
	•	Existing frontend API integration.
Do not duplicate existing infrastructure.
Phase 2 — Database foundation
Create versioned migrations for:
	•	Organisation management.
	•	User membership.
	•	Mines.
	•	Licence verification.
	•	Monitoring zones.
	•	Subscriptions.
Phase 3 — Database security
Implement:
	•	Membership helper functions.
	•	Mine access helper functions.
	•	RLS policies.
	•	Database grants.
	•	Audit controls.
	•	Automated policy tests.
Phase 4 — API
Implement the FastAPI application.
Connect Supabase Auth and database access.
Implement organisation, mine and licence endpoints.
Phase 5 — Processing infrastructure
Implement the PostgreSQL job queue.
Create the worker.
Implement job claiming, heartbeats, retries and failure recovery.
Phase 6 — Intelligence database
Implement:
	•	Satellite observations.
	•	Raster assets.
	•	Processed indicators.
	•	Historical baselines.
	•	Environmental observations.
	•	Risk assessments.
	•	Risk evidence.
Phase 7 — Intelligence API
Connect the intelligence engine to the database.
Expose the mine overview, indicators and assessments.
Phase 8 — CAIMEX
Implement the AI adapter.
Connect Ask SIMORA to authenticated database retrieval.
Implement structured responses and conversation persistence.
Phase 9 — Documents and subscriptions
Implement private document storage, report generation and entitlement checks.
Phase 10 — Integration
Connect the backend to the frontend.
Remove mock data from all integrated screens.
Verify all permissions and workflows.
20. FINAL ACCEPTANCE CRITERIA
The backend is accepted when:
	0.	Users can register and authenticate through Supabase.
	0.	Users can create organisations.
	0.	Multiple users can belong to one organisation.
	0.	Organisation roles are enforced.
	0.	Organisations can register mines.
	0.	Mining licences can be submitted.
	0.	Authorised reviewers can approve or reject mines.
	0.	Unverified mines cannot access operational monitoring.
	0.	Organisations can activate subscriptions.
	0.	Subscription entitlements are enforced.
	0.	Mines can have multiple monitoring zones.
	0.	Satellite observations can be stored against individual mines.
	0.	Background jobs can be queued and processed.
	0.	Processing failures can be recovered.
	0.	Indicators can be stored and retrieved.
	0.	Historical baselines can be maintained.
	0.	Risk assessments can be retrieved with supporting evidence.
	0.	AI conversations are persisted.
	0.	CAIMEX responses are grounded in authorised SIMORA records.
	0.	Reports can be generated and securely downloaded.
	0.	Tenant isolation passes automated tests.
	0.	The frontend receives actual backend information.
Final instruction to the development agent:
Implement this architecture in the existing SIMORA repository. Inspect existing code before changing anything. Preserve working components, avoid duplicate services, use migrations for database changes, and test each implementation phase before moving forward.
Do not substitute mock implementations for functional backend services. Do not mark an integration complete until an actual end-to-end test has succeeded.
The architecture must remain modular, inexpensive to operate and capable of supporting additional mining organisations without redesigning the database.
 
⸻
 
END OF SPECIFICATION
