Simora Tech Spec .md

SIMORA
Technical Research & Implementation Specification
Open-Source Satellite Intelligence Infrastructure
Company: Simora Labs Product: SIMORA Document: Technical Research, Technology Selection & Implementation Instructions Target: Econet E-Novate Hackathon 2026 Geographic focus: Zimbabwe, initially Filabusi and Gwanda Implementation principle: Open-source software, free public datasets, minimal external dependencies and rapid implementation.
 
⸻
 
1. TECHNICAL OBJECTIVE
Build a working satellite intelligence infrastructure that can:
	0.	Locate mining sites using geographic boundaries.
	0.	Automatically discover satellite observations covering those sites.
	0.	Retrieve the necessary satellite data without downloading entire satellite archives.
	0.	Process satellite imagery into useful geospatial indicators.
	0.	Compare observations over time.
	0.	Identify significant environmental and operational changes.
	0.	Generate explainable mining risk assessments.
	0.	Store the resulting intelligence in a structured database.
	0.	Deliver the results to the SIMORA dashboard.
	0.	Make the processed intelligence accessible to CAIMEX.
The system must be modular. Satellite acquisition, processing, risk analysis and AI must operate independently.
The frontend must never process raw satellite imagery.
2. SELECTED TECHNOLOGY STACK
The following is the approved initial stack. Do not introduce alternative technologies without a demonstrated technical requirement.
2.1 Satellite data acquisition
Primary: Copernicus Data Space Ecosystem
Website: https://dataspace.copernicus.eu/
Documentation: https://documentation.dataspace.copernicus.eu/
Use:
	•	Sentinel-1.
	•	Sentinel-2.
	•	STAC catalogue.
	•	Direct data access.
	•	Available cloud processing services where appropriate.
The current STAC endpoint:
https://stac.dataspace.copernicus.eu/v1/
This is the primary official catalogue for discovering Copernicus satellite observations.
Secondary: Element 84 Earth Search
Website: https://element84.com/earth-search/
API:
https://earth-search.aws.element84.com/v1
Use Earth Search as an additional STAC catalogue for cloud-hosted geospatial datasets, particularly when its Cloud Optimised GeoTIFF assets make rapid AOI-specific processing easier.
It provides free-to-use catalogue access and includes Sentinel-1, Sentinel-2, Landsat and Copernicus DEM datasets.
Important: Earth Search does not provide a production availability guarantee. Implement a fallback to Copernicus rather than making the entire application dependent on this service.
2.2 Python geospatial processing
Use the following packages:
￼
Repository references:
	•	https://github.com/rasterio/rasterio
	•	https://github.com/OSGeo/gdal
	•	https://github.com/stac-utils/pystac-client
	•	https://github.com/shapely/shapely
	•	https://github.com/geopandas/geopandas
	•	https://github.com/pyproj4/pyproj
	•	https://github.com/pydata/xarray
	•	https://github.com/corteva/rioxarray
	•	https://github.com/gjoseph92/stackstac
	•	https://github.com/dask/dask
For the first implementation, prioritize PySTAC Client, Rasterio, NumPy, Shapely and GeoPandas.
Do not introduce Dask or distributed computing unless actual processing requirements justify them.
2.3 Satellite indices
Implement these indicators first.
NDVI — vegetation health
NDVI = (B08 - B04) / (B08 + B04)
Sentinel-2:
	•	B08: Near Infrared.
	•	B04: Red.
NDWI — surface water characteristics
NDWI = (B03 - B08) / (B03 + B08)
Sentinel-2:
	•	B03: Green.
	•	B08: Near Infrared.
NDMI — vegetation and surface moisture indicator
NDMI = (B08 - B11) / (B08 + B11)
Sentinel-2:
	•	B08: Near Infrared.
	•	B11: Shortwave Infrared.
NDMI is an additional useful indicator for monitoring moisture-related changes.
All calculations must:
	•	Handle division by zero.
	•	Mask invalid pixels.
	•	Handle NoData values.
	•	Preserve spatial reference information.
	•	Record spatial resolution.
	•	Record observation dates.
	•	Use consistent resampling where bands have different native resolutions.
Do not silently interpolate missing observations.
2.4 Cloud and image quality processing
Use Sentinel-2 Level-2A Scene Classification Layer (SCL).
Mask:
	•	Cloud shadows.
	•	Medium-probability clouds.
	•	High-probability clouds.
	•	Cirrus.
	•	Invalid pixels.
	•	Other unsuitable observations.
Do not classify cloud-obscured areas as normal environmental conditions.
Every processed observation must contain:
	•	Cloud coverage estimate.
	•	Valid pixel percentage.
	•	NoData percentage.
	•	Observation date.
	•	Processing status.
	•	Quality assessment.
If usable coverage is insufficient, return insufficient data.
2.5 Rainfall data
Primary: CHIRPS
Website: https://www.chc.ucsb.edu/data/chirps
Additional African access:
https://www.ubramplab.org/data/gridded/
Use CHIRPS rainfall datasets for:
	•	Daily rainfall.
	•	Five-day rainfall.
	•	Monthly accumulation.
	•	Seasonal rainfall.
	•	Historical rainfall baselines.
The University of Botswana RAMP Lab provides an accessible interface for African gridded rainfall datasets, including GeoTIFF and NetCDF outputs.
Secondary: NASA GPM IMERG
Website: https://gpm.nasa.gov/data/imerg
Use IMERG for additional rainfall observations and shorter-timescale rainfall analysis.
Select Early or Late products when timeliness is important, and Final products when retrospective accuracy is more important.
NASA Earthdata registration may be required for certain access workflows.
Do not combine rainfall measurements with incompatible units or time intervals.
3. MINING REFERENCE DATABASE
SIMORA must have a separate mining reference dataset.
This is not the same as the private customer mine database.
3.1 WAPHA Global Metal Mines Database
Dataset:
https://zenodo.org/records/8324697
This is an important open dataset for the initial implementation.
It includes:
	•	Active metal mines.
	•	Inactive metal mines.
	•	Tailings storage facilities.
	•	Tailings dam failure reference data.
The published dataset is CC0.
Import the available files into the SIMORA reference database.
The dataset must retain its original source, publication date and geographic accuracy limitations.
It is a reference dataset, not a complete or authoritative register of Zimbabwean mining licences.
3.2 Global Tailings Portal
https://tailing.grida.no/
Use as an additional reference source where access is authorised.
Do not build a mandatory dependency on this portal because full dataset access may require permission.
3.3 OpenStreetMap
https://www.openstreetmap.org/
Use OpenStreetMap for:
	•	Roads.
	•	Settlements.
	•	Waterways.
	•	Geographic context.
	•	Nearby infrastructure.
Respect the Open Database License and provide appropriate attribution.
Do not use the public OSM tile servers as an unlimited commercial map hosting service.
4. GIS DATABASE AND MAP DELIVERY
4.1 PostGIS
Use PostGIS as the spatial database extension for PostgreSQL.
https://postgis.net/
Store:
	•	Mine boundaries.
	•	Monitoring zones.
	•	Geographic observations.
	•	Risk locations.
	•	Waterway intersections.
	•	Spatial analysis results.
Use GeoJSON for transferring geographic information between services.
4.2 TiTiler
Repository:
https://github.com/developmentseed/titiler
Use TiTiler to serve Cloud Optimised GeoTIFF imagery through tile endpoints.
This prevents the frontend from downloading entire raster files.
Use it for:
	•	Satellite imagery overlays.
	•	NDVI layers.
	•	NDWI layers.
	•	Land disturbance layers.
	•	Raster comparison views.
4.3 MapLibre GL JS
Repository:
https://github.com/maplibre/maplibre-gl-js
Use MapLibre for the SIMORA interactive map.
The interface should display:
	•	Mine boundary.
	•	Selected monitoring zone.
	•	Satellite imagery.
	•	Environmental layers.
	•	Risk locations.
	•	Historical changes.
The map must remain visually restrained and consistent with the main application.
5. PROCESSING ARCHITECTURE
Implement the following pipeline.
Stage 1: Mine registration
Receive:
	•	Mine identifier.
	•	Organisation identifier.
	•	Mine name.
	•	Geographic boundary.
	•	Monitoring zones.
	•	Approved status.
Validate the boundary and convert it to a suitable geographic geometry.
Stage 2: Satellite discovery
Query the STAC catalogue using:
	•	Geographic boundary.
	•	Date interval.
	•	Satellite collection.
	•	Cloud coverage constraints.
	•	Required data bands.
Search Sentinel-2 Level-2A and Sentinel-1 GRD.
Retrieve metadata before downloading or reading imagery.
Do not retrieve an entire scene when only a small area is required.
Stage 3: Data retrieval
Use available Cloud Optimised GeoTIFF assets and HTTP range requests where supported.
Use the relevant catalogue asset URLs.
Read only:
	•	Required geographic window.
	•	Required bands.
	•	Required observation dates.
Avoid retaining unnecessary original satellite files.
Stage 4: Processing
For Sentinel-2:
	•	Apply quality masking.
	•	Calculate NDVI.
	•	Calculate NDWI.
	•	Calculate NDMI.
	•	Generate suitable visualisation layers.
	•	Calculate zonal statistics.
For Sentinel-1:
	•	Retrieve and validate radar observations.
	•	Calculate appropriate backscatter summaries.
	•	Compare observations over time.
	•	Store radar-derived indicators separately from optical indicators.
Do not label simple backscatter differences as confirmed ground deformation.
Stage 5: Historical comparison
For each mine and monitoring zone:
	•	Retrieve the previous valid observation.
	•	Retrieve the relevant historical baseline.
	•	Calculate changes.
	•	Identify anomalous observations.
	•	Record the comparison period.
Seasonal comparisons should be preferred when appropriate to avoid treating normal seasonal changes as abnormal.
Stage 6: Risk assessment
Pass the computed indicators to the mining intelligence engine.
The engine produces a structured assessment.
Stage 7: Storage
Store:
	•	Raw observation metadata.
	•	Processed indicators.
	•	Historical comparisons.
	•	Risk assessments.
	•	Evidence.
	•	Geographic locations.
	•	Confidence.
	•	Data quality.
	•	Processing provenance.
Stage 8: Dashboard delivery
Expose the processed results through authenticated API endpoints.
The dashboard must not depend on direct satellite API calls.
6. MINING INTELLIGENCE ENGINE
Build this as a separate Python module.
Suggested structure:
simora-intelligence/
Responsibilities:
	0.	Receive processed geospatial indicators.
	0.	Compare observations against historical baselines.
	0.	Evaluate configured risk rules.
	0.	Generate risk assessments.
	0.	Identify missing information.
	0.	Create evidence records.
	0.	Produce recommended inspection priorities.
Initial assessment categories:
	•	Normal observation.
	•	Attention required.
	•	Elevated concern.
	•	High concern.
	•	Insufficient data.
Risk severity and confidence must be independent values.
An assessment must explain exactly which measurements caused it.
The initial model must be rules-based and explainable.
Do not implement an unvalidated machine-learning model that claims to predict mine collapses.
7. BACKGROUND PROCESSING
Satellite processing must be asynchronous.
Implement a separate Python worker.
The worker must:
	•	Discover scheduled processing jobs.
	•	Acquire available jobs safely.
	•	Execute satellite discovery and processing.
	•	Update job status.
	•	Retry recoverable failures.
	•	Record processing logs.
	•	Prevent duplicate processing.
	•	Store completed results.
Use a PostgreSQL-backed job table for the initial implementation.
Avoid adding Redis, Kafka or Kubernetes to the hackathon MVP.
Use a single worker initially. Allow additional workers later.
The frontend must receive job states:
	•	Queued.
	•	Discovering.
	•	Downloading.
	•	Processing.
	•	Analysing.
	•	Completed.
	•	Failed.
	•	Insufficient data.
8. DATABASE REQUIREMENTS
Use the existing SIMORA PostgreSQL/PostGIS infrastructure.
Add the following tables where not already present:
satellite_collections
Stores satellite collection definitions.
satellite_observations
Stores acquired observation metadata.
processing_jobs
Tracks background processing.
processed_indicators
Stores NDVI, NDWI, NDMI and other calculated metrics.
historical_baselines
Stores historical reference statistics.
monitoring_zones
Defines individual mine monitoring areas.
risk_assessments
Stores assessment results.
risk_evidence
Stores the measurements supporting assessments.
environmental_observations
Stores rainfall and other environmental measurements.
raster_assets
Stores references to processed raster files.
data_sources
Tracks dataset origin and licensing metadata.
All mine-specific records must be linked to the correct organisation and mine.
Use Row Level Security for tenant isolation.
9. API CONTRACTS
Create these initial endpoints.
Mine intelligence
GET /api/mines/{mine_id}/overview
Returns the current mine monitoring summary.
GET /api/mines/{mine_id}/indicators
Returns available processed indicators.
GET /api/mines/{mine_id}/assessments
Returns risk assessments.
GET /api/mines/{mine_id}/observations
Returns historical observations.
Geographic intelligence
GET /api/mines/{mine_id}/map
Returns mine boundaries and geographic intelligence layers.
GET /api/mines/{mine_id}/zones
Returns monitoring zones.
Satellite processing
POST /api/mines/{mine_id}/processing
Creates a processing job for an authorised mine.
GET /api/processing/{job_id}
Returns job status.
AI integration
POST /api/ai/ask
Accepts a user question and retrieves relevant authorised SIMORA records.
The AI service must not have unrestricted database access.
10. CAIMEX INTEGRATION
All AI requests must use the CAIMEX gateway.
Implement a dedicated AI adapter.
Responsibilities:
	•	Model configuration.
	•	Prompt management.
	•	Structured responses.
	•	Translation.
	•	Context retrieval.
	•	Error handling.
	•	Usage tracking.
Do not hardcode model names until CAIMEX’s actual available model identifiers are confirmed.
AI receives processed intelligence, not raw satellite imagery.
For example:
Input:
	•	Mine: Filabusi demonstration site.
	•	Zone: Tailings monitoring zone.
	•	NDWI change: Computed value.
	•	Rainfall: Computed accumulation.
	•	Observation date: Actual acquisition date.
	•	Data quality: Actual quality assessment.
AI output:
	•	Summary.
	•	Explanation.
	•	Evidence.
	•	Severity from the assessment engine.
	•	Recommended inspection.
	•	Uncertainty.
	•	Translation.
The AI must not modify the original computed severity or fabricate missing evidence.
11. FILE STORAGE
Use object storage for:
	•	Processed raster products.
	•	Satellite visualisations.
	•	Uploaded documents.
	•	Generated PDF reports.
Use Cloud Optimised GeoTIFF for suitable geospatial raster outputs.
Store file references and metadata in PostgreSQL.
Never expose private storage buckets publicly.
For the MVP, use small, clipped raster products rather than maintaining copies of complete satellite scenes.
12. IMPLEMENTATION ORDER
Implement in this exact sequence.
TASK 1 — Repository and environment
Create:
	•	Geospatial processing service.
	•	Satellite discovery module.
	•	Mining intelligence module.
	•	Background worker.
	•	API integration.
Use Python and a reproducible dependency file.
TASK 2 — Mine boundary support
Allow an approved mine polygon to be submitted.
Validate the geometry.
Create a demonstration mine in Filabusi.
TASK 3 — STAC satellite discovery
Connect to Copernicus Data Space STAC.
Add Earth Search as a secondary catalogue.
Successfully retrieve observation metadata for the demonstration mine.
TASK 4 — Sentinel-2 processing
Retrieve suitable Level-2A observations.
Implement cloud masking.
Calculate NDVI, NDWI and NDMI.
Calculate zonal statistics.
TASK 5 — Rainfall intelligence
Retrieve CHIRPS rainfall observations.
Calculate relevant accumulated rainfall periods.
Compare against historical rainfall baselines.
TASK 6 — Sentinel-1 processing
Retrieve available radar observations.
Generate initial radar summaries.
Keep advanced InSAR deformation analysis separate.
TASK 7 — Historical comparisons
Create observation time series.
Calculate changes and establish suitable baselines.
TASK 8 — Mining intelligence
Implement transparent risk rules.
Generate evidence-backed assessments.
TASK 9 — Database and API
Persist results.
Expose the API endpoints.
Implement authentication and mine-level access restrictions.
TASK 10 — Map integration
Connect PostGIS and TiTiler.
Display processed geographic layers through MapLibre.
TASK 11 — CAIMEX
Integrate the AI adapter.
Implement Ask SIMORA using retrieved data.
Add translations.
TASK 12 — Frontend
Connect the dashboard to actual API data.
Remove placeholder metrics and fabricated monitoring results.
TASK 13 — Validation
Run an end-to-end demonstration using the actual satellite observations available for the demonstration mine.
13. PERFORMANCE REQUIREMENTS
	•	Never download an entire satellite archive.
	•	Filter by mine boundary before reading raster assets.
	•	Reuse already processed observations.
	•	Cache catalogue metadata.
	•	Cache processed indicators.
	•	Use asynchronous processing.
	•	Avoid recomputing unchanged observations.
	•	Generate lightweight API responses.
	•	Use raster overviews and appropriate image tiling.
	•	Record processing duration.
	•	Handle missing data gracefully.
The system should be designed around small geographic areas and incremental processing.
Do not promise instantaneous processing of newly acquired satellite scenes.
14. FREE-USE AND LICENSING REQUIREMENTS
The implementation must prioritise permissively licensed open-source components.
Before adding a dependency:
	•	Inspect its repository licence.
	•	Record its version.
	•	Record any additional dependency licensing obligations.
	•	Retain required notices.
	•	Check whether commercial use is permitted.
Important distinctions:
	•	Open-source software does not mean unlimited free hosting.
	•	Public satellite data does not mean unlimited API usage.
	•	Public map data does not mean unlimited public tile-server usage.
	•	Free API quotas can change.
	•	Every external data source must be recorded.
The initial architecture must avoid mandatory paid subscriptions.
Copernicus and Earth Search are free-access data discovery options, subject to their respective usage limits and availability.
No commercial Google Earth Engine dependency is permitted in the initial implementation.
15. ACCEPTANCE CRITERIA
The implementation is not complete until the following can be demonstrated:
	0.	A mine boundary is registered.
	0.	The system queries a satellite catalogue.
	0.	Actual observations are returned.
	0.	Observation dates are displayed.
	0.	Satellite assets can be accessed.
	0.	Sentinel-2 imagery can be processed.
	0.	NDVI is calculated.
	0.	NDWI is calculated.
	0.	NDMI is calculated.
	0.	Rainfall observations are retrieved.
	0.	Historical comparisons are generated where sufficient data exists.
	0.	The mining intelligence engine generates traceable assessments.
	0.	Assessments are stored in PostgreSQL.
	0.	The API returns actual processed results.
	0.	The map displays relevant geographic layers.
	0.	CAIMEX can answer questions grounded in stored SIMORA records.
	0.	Missing or unsuitable data is communicated honestly.
	0.	The system does not fabricate satellite observations.
Final implementation instruction: Build the working pipeline first. Do not spend development time building elaborate dashboards around simulated intelligence. The actual satellite-to-indicator-to-assessment workflow is the foundation of SIMORA.
