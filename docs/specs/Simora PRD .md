Simora PRD .md

SIMORA

Satellite Intelligence for Mining Operations, Risks, and Analytics

Product: SIMORA
Company: Simora Labs
Product category: Mining Intelligence / GIS / Remote Sensing / Environmental Monitoring
Initial market: Zimbabwe
Target customers: Small-scale mining operators, medium-sized mining companies, mining operations managers, EHS officers and government institutions
Business model: Subscription SaaS
Billing: Monthly and annual
Hackathon: Econet E-Novate Hackathon 2026
Status: Product specification / Hackathon MVP

⸻

1. PRODUCT VISION

SIMORA is a satellite-powered mining intelligence platform that monitors mining sites, identifies environmental and operational changes, assesses emerging risks, and translates complex geospatial information into actionable intelligence.

The platform combines satellite imagery, remote sensing, GIS, environmental datasets, historical comparisons, geospatial processing and artificial intelligence.

Its purpose is to bridge the gap between Earth observation data and the people responsible for mining operations.

SIMORA allows mining operators to understand what is happening around their sites, what has changed, where potential problems are emerging, and what actions should be considered.

The platform is designed around one principle:

See the risk before it becomes a disaster.

SIMORA is not simply a GIS application or a satellite image viewer. It is an operational intelligence system that turns geospatial observations into understandable information, alerts, reports and decisions.

2. THE PROBLEM

Mining operations generate significant environmental and operational risks.

These include:

	•	Uncontrolled excavation and ground disturbance.
	•	Changes in terrain around active mining operations.
	•	Water accumulation following heavy rainfall.
	•	Flooding and erosion.
	•	Tailings storage facility changes.
	•	Environmental contamination and sedimentation.
	•	Vegetation loss and land degradation.
	•	Mining activities extending beyond authorised boundaries.
	•	Potential ground-surface deformation.
	•	Limited access to timely and understandable geospatial intelligence.

Existing satellite imagery and environmental datasets contain information that could help identify these changes.

However, accessing, processing, interpreting and translating that information requires specialised GIS and remote-sensing knowledge.

Most mining operators do not have a simple operational interface that combines these datasets into one understandable system.

SIMORA addresses this gap.

3. TARGET USERS

3.1 Mining Operations Managers

Responsible for understanding site conditions, operational changes, emerging risks and the overall status of their mining operations.

Primary needs:

	•	Current site intelligence.
	•	Historical site comparisons.
	•	Operational risk summaries.
	•	Alerts requiring attention.
	•	Reports for management meetings.
	•	Questions answered using their mine’s actual data.

3.2 Environmental, Health and Safety Officers

Responsible for monitoring environmental conditions and supporting workplace safety.

Primary needs:

	•	Environmental monitoring.
	•	Water and rainfall analysis.
	•	Land disturbance monitoring.
	•	Inspection priorities.
	•	Tailings and downstream monitoring.
	•	Environmental reporting.

3.3 Mining Supervisors

Responsible for daily operational oversight.

Primary needs:

	•	Understandable alerts.
	•	Site-specific changes.
	•	Daily inspection priorities.
	•	Morning briefing summaries.
	•	Mobile-friendly information.

3.4 Government and Regulatory Institutions

Institutions responsible for monitoring mining activities, environmental compliance and authorised operations.

Primary needs:

	•	Regional mining intelligence.
	•	Environmental monitoring.
	•	Boundary comparisons.
	•	Historical changes.
	•	Compliance documentation.
	•	Aggregated monitoring across authorised sites.

Government access must operate under separate institutional permissions. A regulator must not automatically receive unrestricted access to private operational records.

4. CORE PRODUCT ARCHITECTURE

SIMORA consists of four principal technical layers.

	0.	Satellite and external data acquisition.
	0.	Geospatial processing and intelligence.
	0.	Risk assessment and AI interpretation.
	0.	User-facing operational intelligence.

4.1 Data acquisition layer

The system obtains satellite imagery and supporting datasets for authorised mining sites.

Primary satellite sources

Sentinel-2

	•	Optical imagery.
	•	Vegetation indices.
	•	Water indices.
	•	Land-cover changes.
	•	Excavation and disturbance monitoring.

Sentinel-1

	•	Synthetic Aperture Radar.
	•	Radar-based surface observations.
	•	Cloud-independent observations.
	•	Potential surface deformation analysis through InSAR workflows.

Supporting datasets

	•	NASA GPM / IMERG rainfall data.
	•	CHIRPS historical rainfall.
	•	Digital elevation models.
	•	HydroSHEDS river networks.
	•	OpenStreetMap geographic features.
	•	Global mining reference datasets.
	•	Tailings facility reference datasets.
	•	Land-cover datasets.
	•	Authorised mine boundaries and user-provided operational data.

Data acquisition requirements

The system must:

	0.	Identify the authorised mine boundary.
	0.	Convert the boundary into a suitable area of interest.
	0.	Query available satellite collections.
	0.	Identify suitable observations.
	0.	Retrieve only the required geographic coverage and bands.
	0.	Record acquisition dates and source metadata.
	0.	Handle missing, delayed and cloudy observations.
	0.	Schedule subsequent data updates.

The system must not download entire satellite archives when only a small mine-specific geographic area is required.

Satellite data acquisition should be asynchronous and must not block the dashboard.

4.2 Processing and geospatial intelligence layer

This layer converts raw satellite observations into useful geospatial measurements.

Processing must happen independently of the frontend.

Vegetation intelligence

Calculate NDVI:

NDVI = (NIR - Red) / (NIR + Red)

Use cases:

	•	Vegetation loss.
	•	Rehabilitation monitoring.
	•	Land degradation.
	•	Changes surrounding mine operations.

Water intelligence

Calculate NDWI:

NDWI = (Green - NIR) / (Green + NIR)

Use cases:

	•	Surface water changes.
	•	Water accumulation.
	•	Changes around tailings facilities.
	•	Water-related environmental monitoring.

NDWI is an indicator of surface-water characteristics, not a direct measurement of water contamination.

Land disturbance intelligence

Compare historical and recent observations to identify:

	•	Newly disturbed areas.
	•	Expansion of excavation footprints.
	•	Vegetation removal.
	•	Changes in land cover.
	•	Disturbance beyond recorded operational boundaries.

Rainfall intelligence

Analyse:

	•	Daily rainfall.
	•	Accumulated rainfall.
	•	Recent heavy rainfall.
	•	Historical rainfall patterns.
	•	Seasonal deviations.
	•	Rainfall preceding observed site changes.

Ground deformation intelligence

Investigate Sentinel-1 InSAR processing to measure changes in ground-surface position over time.

Potential applications:

	•	Tailings facility deformation monitoring.
	•	Surface movement around selected mining areas.
	•	Identifying persistent deformation patterns.

This capability requires appropriate radar processing, coherence assessment, atmospheric corrections and specialist validation.

It must not be presented as direct underground shaft or pit stability measurement.

Geospatial processing requirements

	•	Processing must be asynchronous.
	•	Reuse previously processed observations.
	•	Avoid duplicate processing jobs.
	•	Support geographic clipping.
	•	Support time-series analysis.
	•	Maintain processing provenance.
	•	Generate lightweight JSON and GeoJSON outputs.
	•	Store raster products in cloud-optimised formats where appropriate.
	•	Maintain quality and confidence metadata.

4.3 Mining intelligence and risk engine

This is SIMORA’s proprietary product layer.

The system combines processed observations into mine-specific intelligence.

The engine must evaluate:

	•	Vegetation changes.
	•	Water changes.
	•	Rainfall exposure.
	•	Land disturbance.
	•	Ground deformation indicators.
	•	Tailings-related observations.
	•	Environmental changes.
	•	Changes relative to authorised mine boundaries.

Risk assessment

Each monitored zone receives an explainable assessment.

Initial risk categories:

	•	Normal observation.
	•	Attention required.
	•	Elevated concern.
	•	High concern.
	•	Insufficient data.

These categories represent monitoring priorities, not certified engineering safety classifications.

Risk scoring

The first implementation should use an explainable, configurable rules-based system.

A weighted model may be introduced:

R = f(V, W, D, G, P, Q)

Where:

	•	V = vegetation change.
	•	W = water-related change.
	•	D = land disturbance.
	•	G = ground deformation evidence.
	•	P = rainfall exposure.
	•	Q = data quality and confidence.

The engine must not allow poor-quality observations to create falsely confident alerts.

Risk severity and confidence must be represented separately.

Each assessment must include:

	•	Assessment date.
	•	Satellite acquisition date.
	•	Geographic zone.
	•	Observed changes.
	•	Previous baseline.
	•	Severity.
	•	Confidence.
	•	Supporting datasets.
	•	Recommended inspection or follow-up action.
	•	Explanation of missing information.

5. USER EXPERIENCE AND INTERFACE

SIMORA must use a minimal, premium, data-first interface.

The primary design inspiration is the Apple Weather application, particularly its current conditions screen, forecast cards, expandable metric details and historical visualisations.

The application should adopt an earthly-space visual identity.

Visual identity

	•	Deep midnight and charcoal backgrounds.
	•	Atmospheric satellite imagery.
	•	Subtle gradients.
	•	Restrained use of colour.
	•	Clear typography.
	•	High-quality charts.
	•	Minimal controls.
	•	Carefully controlled information density.
	•	Consistent viewport and safe-area handling.

Warning colours must have clear meaning and must not be used decoratively.

The application must not resemble a conventional GIS control panel or an AI-generated administrative dashboard.

5.1 Main dashboard: Mine conditions

The first screen must communicate the current state of the selected mining operation.

The main dashboard should display:

	•	Mine name.
	•	Mine location.
	•	Current overall monitoring status.
	•	Main risk assessment.
	•	Most recent satellite observation.
	•	Data freshness.
	•	Short operational summary.

The main figure should be the most important current operational indicator, rather than an arbitrary aggregate number.

Example:

FILABUSI — MINE OPERATIONS

Monitoring status: Attention required

Two monitoring zones have new observations requiring inspection.

Last optical observation: 2 December 2026

Radar observation: Display actual available acquisition date.

The example is illustrative and must only be populated with real computed data.

5.2 Continuous intelligence feed

The dashboard should continue vertically into a structured intelligence feed.

This is one continuous experience, not a collection of unrelated application tabs.

Potential sections:

Environmental conditions

	•	Rainfall accumulation.
	•	Recent rainfall.
	•	Surface water changes.
	•	Vegetation condition.

Ground and operational changes

	•	Land disturbance.
	•	Excavation expansion.
	•	Ground-surface movement indicators.
	•	Changes around shafts and pits.

Tailings and surrounding environment

	•	Water changes.
	•	Vegetation changes.
	•	Downstream river observations.
	•	Sedimentation indicators where measurable.

Monitoring outlook

	•	Upcoming satellite acquisitions where known.
	•	Scheduled processing.
	•	Expected data refresh.
	•	Outstanding monitoring gaps.

The interface must distinguish observed measurements from modelled forecasts.

SIMORA should not claim to forecast a future mine collapse simply because it can display future dates or historical trends.

5.3 Metric cards and detailed views

Each important measurement should have its own interactive card.

Examples:

	•	Vegetation health.
	•	Water conditions.
	•	Rainfall.
	•	Land disturbance.
	•	Surface deformation.
	•	Tailings monitoring.
	•	Boundary changes.

Each card must show:

	•	Current value or assessment.
	•	Change from previous observation.
	•	Status.
	•	Observation date.
	•	A small trend graph.

When a user selects a metric, the system opens its detailed intelligence view.

Detailed metric view

The detail view includes:

	0.	Selected metric and its current assessment.
	0.	Interactive time-series chart.
	0.	Historical observations.
	0.	Calendar navigation.
	0.	Daily or observation-specific summaries.
	0.	Previous-period comparison.
	0.	Geographic map highlighting the relevant zone.
	0.	Source and confidence information.
	0.	Recommended follow-up actions.

Selecting a calendar date must retrieve the actual observation and processing record associated with that date.

The calendar must distinguish:

	•	Observation dates.
	•	Processing dates.
	•	Forecast dates.
	•	Dates with unavailable data.

6. GIS AND INTERACTIVE MINE MAP

SIMORA must provide an interactive geographic representation of each authorised mining operation.

The map should support:

	•	Mine boundaries.
	•	Mining zones.
	•	Satellite imagery layers.
	•	Vegetation layers.
	•	Water layers.
	•	Disturbance layers.
	•	Tailings facility boundaries.
	•	Nearby waterways.
	•	Risk zones.
	•	Historical comparisons.

Users should be able to select a geographic zone and inspect its available intelligence.

The map must support layer visibility controls without overwhelming the main dashboard.

The primary dashboard should remain data-first; the full GIS experience should be available when the user needs it.

7. SIMORA AI — ASK YOUR MINE

SIMORA includes an AI assistant accessible through a floating button in the bottom-right corner.

The assistant must be able to interact with the user’s authorised mine data.

It is not a general chatbot disconnected from the application.

7.1 Contextual intelligence

When a user asks a question, the assistant should retrieve relevant information from the SIMORA data layer.

Examples:

	•	Which monitoring zones have deteriorated this month?
	•	What changed around the tailings facility?
	•	How much rainfall has the site received recently?
	•	Which areas require inspection?
	•	Compare the latest observations with last month.
	•	Explain why this alert was generated.

Answers must be grounded in actual records.

The assistant must identify when information is unavailable.

It must not invent satellite readings, risk scores, acquisition dates or predictions.

7.2 Contextual metric conversations

When a user opens a specific metric or observation, the AI assistant should automatically receive that context.

For example:

A manager opens the rainfall analysis for 3 December.

The assistant knows:

	•	The selected mine.
	•	The selected geographic zone.
	•	The selected metric.
	•	The observation date.
	•	Available rainfall records.
	•	Relevant historical comparisons.

The user can then ask questions without repeatedly explaining what they are looking at.

The detailed view should include a contextual chat input at the bottom.

Once a conversation starts, the input becomes part of the conversation interface.

7.3 Operational document assistant

The assistant must also support document-based management tasks.

Users should be able to upload PDF and DOCX documents.

Potential workflows:

	•	Generate a morning safety briefing.
	•	Create an environmental monitoring report.
	•	Prepare a monthly operational summary.
	•	Generate an inspection checklist.
	•	Draft a compliance report.
	•	Compare observations against an uploaded reporting template.
	•	Summarise mine monitoring records.
	•	Produce management meeting documents.

Generated documents must clearly separate measured evidence, interpretation and recommendations.

AI-generated documents must not be presented as certified engineering assessments or regulatory submissions without the required human review.

8. MULTILINGUAL INTELLIGENCE

SIMORA must support:

	•	English.
	•	Shona.
	•	isiNdebele.

Users should be able to change the language of alerts and summaries.

Technical terminology should retain its meaning.

Where no reliable standard local-language equivalent exists, the system should use a simple explanation alongside the technical term.

Translated alerts must preserve the severity, uncertainty and recommended actions of the original assessment.

9. ALERTS AND NOTIFICATIONS

SIMORA must generate notifications when monitoring conditions change significantly.

Initial alert categories:

	•	New land disturbance.
	•	Significant vegetation change.
	•	Unusual surface-water changes.
	•	Heavy rainfall exposure.
	•	Potentially concerning surface deformation.
	•	Tailings monitoring anomalies.
	•	Missing or delayed observations.
	•	Boundary-related changes.

Each alert must include:

	•	Mine.
	•	Geographic location.
	•	Alert category.
	•	Severity.
	•	Observation date.
	•	Evidence.
	•	Confidence.
	•	Recommended follow-up.
	•	A link to the relevant map and detailed analysis.

Notification channels:

	•	In-app notifications.
	•	Email.
	•	WhatsApp integration.
	•	SMS integration.

WhatsApp and SMS are subsequent development capabilities if not available during the hackathon.

10. DOCUMENTATION AND REPORTING

SIMORA must allow authorised users to generate and export documents.

Initial outputs:

	•	Daily monitoring summary.
	•	Morning safety briefing.
	•	Weekly site monitoring report.
	•	Monthly environmental report.
	•	Risk and inspection summary.
	•	Historical comparison report.

Export formats:

	•	PDF.
	•	DOCX.
	•	CSV.
	•	GeoJSON where relevant.

Reports must include the observation period, data sources, acquisition dates, processing information and limitations.

11. ACCOUNT MANAGEMENT AND MINE VERIFICATION

SIMORA is a subscription-based business application.

Access to mine-specific intelligence must be restricted.

11.1 Registration

The user creates an account with:

	•	Full name.
	•	Work email.
	•	Organisation.
	•	Password.
	•	Contact information.

11.2 Organisation setup

The user establishes or joins an organisation.

An organisation may manage multiple authorised mining sites.

11.3 Subscription selection

Two initial commercial plans:

Small Operations

Designed for smaller mining operations.

Includes:

	•	Limited number of mine sites.
	•	Essential satellite indicators.
	•	Standard monitoring summaries.
	•	Basic alerts.
	•	Historical comparisons.
	•	Limited AI queries and reporting.

Professional Operations

Designed for larger SMEs and more demanding operations.

Includes:

	•	Higher site limits.
	•	Expanded monitoring capabilities.
	•	More historical analysis.
	•	Advanced GIS layers.
	•	More users.
	•	Enhanced AI analysis.
	•	More reporting capabilities.
	•	Expanded alerting.

Both plans support monthly and annual billing.

Actual prices and quotas must be configurable rather than hardcoded.

Government and institutional licensing can be introduced separately.

11.4 Mine registration

Users must register a mine before receiving its private monitoring information.

Required information:

	•	Mine name.
	•	Mining location.
	•	Geographic coordinates or boundary polygon.
	•	Mining activity type.
	•	Relevant operating authority or licence documentation.
	•	Organisation details.
	•	Authorised contact person.

The system should accept GeoJSON and other supported geographic boundary formats.

11.5 Licence verification

A mine registration enters a pending verification state.

An authorised SIMORA administrator reviews the submitted documentation.

Possible states:

	•	Pending review.
	•	Additional information required.
	•	Approved.
	•	Rejected.
	•	Suspended.

Users must not receive private mine intelligence before approval.

Verification must be recorded in an audit log.

SIMORA must not claim that satellite imagery independently verifies ownership or legal mining rights.

11.6 Subscription activation

The preferred commercial workflow is:

	0.	Account registration.
	0.	Organisation creation.
	0.	Subscription selection.
	0.	Mine registration.
	0.	Licence verification.
	0.	Payment confirmation and subscription activation.
	0.	Access to approved mine intelligence.

The system may collect payment before or after verification depending on the commercial arrangement, but must never activate private mine access before approval.

11.7 Billing

Support:

	•	Monthly subscriptions.
	•	Annual subscriptions.
	•	Plan upgrades.
	•	Plan downgrades.
	•	Subscription renewal.
	•	Failed payment states.
	•	Cancellation.
	•	Invoices.
	•	Billing history.

Payment integration must be provider-independent.

12. USER ROLES AND PERMISSIONS

Initial roles:

Organisation Owner

	•	Manage organisation.
	•	Manage subscriptions.
	•	Register mines.
	•	Invite users.
	•	Assign permissions.

Operations Manager

	•	View approved mine intelligence.
	•	Review alerts.
	•	Generate reports.
	•	Use AI assistant.

EHS Officer

	•	Review environmental monitoring.
	•	Manage inspection workflows.
	•	Generate environmental reports.

Supervisor

	•	View assigned operational intelligence.
	•	Review alerts.
	•	Access inspection instructions.

SIMORA Administrator

	•	Review mine documentation.
	•	Approve or reject registrations.
	•	Manage platform users.
	•	Monitor data-processing jobs.
	•	Manage subscriptions and support.

Government / Institutional User

	•	Access specifically authorised institutional datasets.
	•	View permitted regional monitoring.
	•	Generate authorised reports.

Permissions must be enforced server-side, not merely hidden in the interface.

13. SUBSCRIPTION AND DATA ISOLATION

SIMORA must operate as a multi-tenant SaaS platform.

Requirements:

	•	Each organisation has its own data boundary.
	•	Mine boundaries are private.
	•	Mine-specific observations are protected.
	•	AI queries are restricted to authorised records.
	•	Uploaded documents are private.
	•	User access is role-based.
	•	Sensitive actions are logged.
	•	Organisation administrators control membership.

The system must never expose one mining company’s private operational information to another company.

14. TECHNICAL ARCHITECTURE

The application should separate the frontend, geospatial processing, intelligence engine and AI services.

Frontend

	•	React.
	•	TypeScript.
	•	Vite.
	•	Tailwind CSS.
	•	MapLibre GL JS.
	•	Recharts or an equivalent charting library.

Core backend

	•	Supabase Auth.
	•	PostgreSQL.
	•	PostGIS.
	•	Supabase Row Level Security.
	•	Secure API services.

Geospatial processing

	•	Python.
	•	GDAL.
	•	Rasterio.
	•	Xarray.
	•	rioxarray.
	•	PySTAC Client.
	•	stackstac.
	•	GeoPandas.
	•	Shapely.
	•	eo-learn.
	•	MintPy for the later InSAR capability.

Satellite data access

	•	Copernicus Data Space Ecosystem.
	•	STAC API.
	•	Sentinel-1.
	•	Sentinel-2.
	•	NASA GPM.
	•	CHIRPS.

Geospatial delivery

	•	Cloud Optimised GeoTIFF.
	•	TiTiler.
	•	GeoJSON.
	•	PostGIS.
	•	MapLibre.

AI

CAIMEX must be the primary AI gateway.

All model requests should pass through a configurable CAIMEX integration.

The application should support multiple model providers through a common AI adapter.

The model selected for a task must be configurable.

No model name or model identifier should be hardcoded until actual CAIMEX access and model availability have been confirmed.

AI task allocation

	•	Risk explanation: reasoning-capable model.
	•	Translation: multilingual model.
	•	Ask SIMORA: tool-calling or structured-output-capable model.
	•	Document generation: model suitable for long-form structured writing.

The AI layer must never calculate or independently invent the underlying satellite risk measurements.

Storage

	•	PostgreSQL/PostGIS for operational and spatial records.
	•	Object storage for satellite products and uploaded documents.
	•	Cloud Optimised GeoTIFF for suitable raster products.
	•	JSON/GeoJSON for processed intelligence.

Background processing

Satellite acquisition and processing must run in background jobs.

The frontend should receive job status rather than waiting for satellite processing to finish.

The system must support retries, job tracking, processing logs and failure states.

15. CORE DATA ENTITIES

Initial database entities:

	•	users
	•	organisations
	•	organisation_members
	•	subscriptions
	•	plans
	•	payments
	•	mines
	•	mine_boundaries
	•	mine_documents
	•	mine_verifications
	•	monitoring_zones
	•	satellite_sources
	•	satellite_observations
	•	processing_jobs
	•	processed_indicators
	•	historical_baselines
	•	risk_assessments
	•	risk_evidence
	•	alerts
	•	notifications
	•	inspections
	•	inspection_records
	•	ai_conversations
	•	ai_messages
	•	document_uploads
	•	generated_reports
	•	audit_logs

All mine-specific records must include appropriate organisation and mine ownership references.

16. HACKATHON MVP

The hackathon version must demonstrate an actual working end-to-end intelligence workflow.

The objective is not to build every feature in this document in five days.

The MVP should concentrate on a small number of reliable monitoring indicators.

MVP scope

1. Mine setup

	•	Register a demonstration mine.
	•	Define its geographic boundary.
	•	Load reference mine data.
	•	Display the mine on an interactive map.

2. Satellite data

	•	Retrieve Sentinel-2 observations.
	•	Retrieve Sentinel-1 observations where practical.
	•	Retrieve rainfall data.
	•	Display acquisition dates.

3. Processing

	•	NDVI.
	•	NDWI.
	•	Land-cover or disturbance comparison.
	•	Rainfall accumulation.
	•	Historical comparison where available.

4. Intelligence

	•	Generate a rules-based assessment.
	•	Identify changes.
	•	Generate evidence-backed alerts.
	•	Display confidence and data freshness.

5. Dashboard

	•	Mine overview.
	•	Monitoring status.
	•	Metric cards.
	•	Historical charts.
	•	Interactive mine map.
	•	Detailed metric views.

6. AI

	•	CAIMEX integration.
	•	Ask SIMORA.
	•	Contextual questions.
	•	English, Shona and isiNdebele alert explanations.

7. Reporting

	•	Generate one daily operational summary.
	•	Export one sample PDF report.

Demonstration geography

Start with Filabusi and one additional site selected by the team based on suitable geographic data availability.

The second site should be fixed before the demonstration dataset is prepared.

Explicitly deferred

	•	Full commercial payment processing.
	•	Production licence verification.
	•	Full multi-organisation administration.
	•	Automated WhatsApp and SMS.
	•	Advanced InSAR deformation analysis.
	•	Fully automated regulatory submissions.
	•	Large-scale nationwide monitoring.
	•	Predictive machine-learning models requiring validated training data.

These capabilities belong to the commercial roadmap, not the minimum viable hackathon submission.

17. PRODUCT ROADMAP

Phase 1 — Hackathon prototype

Working satellite-to-dashboard pipeline, initial indicators, risk assessments, CAIMEX integration, map and multilingual alerts.

Phase 2 — Commercial pilot

	•	Mine registration.
	•	Licence verification.
	•	Organisation management.
	•	Subscription billing.
	•	More mining sites.
	•	Improved historical baselines.
	•	Document generation.
	•	User permissions.
	•	Inspection workflows.

Phase 3 — Advanced mining intelligence

	•	InSAR time-series monitoring.
	•	Advanced tailings monitoring.
	•	Better change detection.
	•	Site-specific risk models.
	•	More detailed environmental analysis.
	•	WhatsApp and SMS alerts.
	•	Automated monitoring schedules.

Phase 4 — Institutional platform

	•	Government dashboards.
	•	Regional monitoring.
	•	Regulatory reporting.
	•	Multi-site portfolio intelligence.
	•	Mining association partnerships.
	•	Insurance and institutional integrations.

18. SECURITY, SAFETY AND RESPONSIBLE AI

SIMORA is a safety-support platform.

The system must not represent an AI-generated assessment as a certified engineering conclusion.

Requirements:

	0.	Every alert must have traceable evidence.
	0.	Every observation must have a source and date.
	0.	Missing information must be communicated.
	0.	Risk scores must be explainable.
	0.	Confidence must be separate from severity.
	0.	AI must only interpret available SIMORA records.
	0.	AI must not invent measurements or dates.
	0.	Sensitive mine data must be protected.
	0.	User permissions must be enforced server-side.
	0.	Critical recommendations must allow human review.

A lack of detected anomalies must never be represented as proof that a mine is safe.

19. SUCCESS CRITERIA

The hackathon MVP is successful when:

	•	A mine boundary can be registered.
	•	Satellite observations can be discovered and retrieved.
	•	At least three indicators can be calculated or reliably retrieved.
	•	Historical comparisons can be displayed.
	•	The intelligence engine can produce a traceable assessment.
	•	The dashboard can display actual processed information.
	•	The map can display relevant geographic layers.
	•	CAIMEX can answer questions using authorised mine records.
	•	At least one alert can be presented in English, Shona and isiNdebele.
	•	A sample operational report can be generated.
	•	The demonstration works reliably without depending on fabricated live satellite readings.

20. PRODUCT POSITIONING

SIMORA is a mining intelligence platform that transforms satellite observations into actionable operational and environmental intelligence.

It combines Earth observation, GIS, remote sensing, risk monitoring and artificial intelligence in one unified application.

Its value is not simply providing satellite images.

Its value is making satellite intelligence understandable, accessible and useful to the people responsible for mining operations.

SIMORA — See the risk before it becomes a disaster.

Dedicated to the miners who deserve to come home.