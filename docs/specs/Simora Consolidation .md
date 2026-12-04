Simora Consolidation .md

SIMORA — COMPLETE TECHNICAL ARCHITECTURE & INTELLIGENCE ENGINEERING SPECIFICATION
Organisation: Simora Labs Product: SIMORA — Satellite Intelligence for Mining Operations, Risks, and Analytics Document: Consolidated Technical Architecture Version: 1.0 Date: 4 December 2026 Implementation agent: Claude Code Primary environment: React, TypeScript, Supabase, PostgreSQL/PostGIS, Python geospatial processing, Cloudflare and CAIMEX API.
 
⸻
 
PART I — ENGINEERING MANDATE
1. What SIMORA is being built to do
SIMORA is a mining intelligence platform that transforms satellite observations, geospatial information, environmental measurements, mine records and operational evidence into structured, actionable intelligence.
It must support mining organisations in understanding:
	•	Changes occurring across their mine sites.
	•	Ground and terrain conditions that warrant investigation.
	•	Surface-water and rainfall exposure.
	•	Environmental changes.
	•	Operational footprint changes.
	•	Infrastructure and access changes.
	•	Historical trends and anomalies.
	•	Evidence supporting potential risks.
	•	Information requiring human verification or intervention.
SIMORA is not simply a satellite imagery viewer, a mining statistics dashboard or an AI chatbot.
It is a persistent, mine-specific intelligence system.
The platform must maintain a structured understanding of each authorised mine, continuously incorporate new evidence, evaluate changes against relevant historical conditions and communicate important findings clearly.
The fundamental processing chain is:
External data → validated observations → scientific measurements → historical analysis → anomaly detection → risk assessment → intelligence events → human verification and action.
CAIMEX powers the AI layer that interprets and communicates this information. It does not replace the scientific processing engine.
1.1 Engineering principles
Every implementation decision must follow these principles:
	1.	Scientific correctness takes priority over impressive-looking outputs.
	2.	Evidence must be traceable to its original source.
	3.	Historical comparisons must account for seasonality, sensor differences and missing data.
	4.	Mine intelligence must operate at both mine-wide and localised spatial levels.
	5.	An anomaly is not automatically a hazard.
	6.	A hazard indicator is not automatically an imminent incident.
	7.	Missing observations must never be interpreted as normal conditions.
	8.	AI must not invent measurements, forecasts, engineering conclusions or source evidence.
	9.	Mine information must remain isolated between organisations.
	10.	Expensive processing must run asynchronously.
	11.	Large geospatial files must not be unnecessarily downloaded or stored in the application database.
	12.	Every derived result must have a reproducible processing history.
	13.	The application must communicate uncertainty and data limitations.
	14.	Subscription restrictions must not compromise scientific accuracy.
	15.	The system must be modular enough to accommodate additional datasets, sensors and analytical models.
 
⸻
 
PART II — COMPLETE SYSTEM ARCHITECTURE
2. Overall architecture
Implement SIMORA as a modular application with a dedicated geospatial processing environment.
The system should consist of six major layers.
Layer 1 — Application and access
Responsibilities:
	•	Web application.
	•	User authentication.
	•	Organisation accounts.
	•	Mine registration.
	•	Licence verification.
	•	User roles.
	•	Subscription management.
	•	Mine permissions.
	•	Dashboard and reporting interfaces.
Technology:
	•	React.
	•	TypeScript.
	•	Vite.
	•	Supabase Auth.
	•	Supabase PostgreSQL.
	•	Supabase Row Level Security.
	•	Cloudflare Pages for frontend hosting.
Layer 2 — Authoritative data infrastructure
Responsibilities:
	•	Mine records.
	•	Boundaries and zones.
	•	Assets.
	•	Satellite observation metadata.
	•	Derived measurements.
	•	Historical records.
	•	Intelligence events.
	•	Documents.
	•	Audit logs.
	•	Evidence lineage.
Technology:
	•	PostgreSQL.
	•	PostGIS.
	•	PostgreSQL full-text search.
	•	pgvector.
	•	Cloudflare R2 or compatible object storage.
Layer 3 — Geospatial and scientific processing
Responsibilities:
	•	Satellite discovery.
	•	Raster retrieval.
	•	Image preprocessing.
	•	Cloud and quality masking.
	•	Spectral indices.
	•	Radar processing.
	•	Terrain analysis.
	•	Spatial change detection.
	•	Historical comparison.
	•	Time-series analysis.
	•	Geospatial aggregation.
Technology:
	•	Python.
	•	GDAL.
	•	Rasterio.
	•	GeoPandas.
	•	Shapely.
	•	Xarray.
	•	NumPy.
	•	SciPy.
	•	scikit-image.
	•	PyProj.
	•	Dask where appropriate.
Layer 4 — Intelligence engine
Responsibilities:
	•	Historical baselines.
	•	Anomaly detection.
	•	Risk models.
	•	Multi-source evidence fusion.
	•	Intelligence event generation.
	•	Confidence and uncertainty.
	•	Prioritisation.
	•	Event lifecycle.
	•	Human review.
Technology:
	•	Python analytical services.
	•	PostgreSQL.
	•	PostGIS.
	•	Deterministic rules and statistical models.
Layer 5 — AI intelligence
Responsibilities:
	•	Ask SIMORA.
	•	Contextual explanations.
	•	Document intelligence.
	•	Report generation.
	•	Multilingual interaction.
	•	Operational assistance.
	•	Retrieval-augmented generation.
	•	AI tool orchestration.
Primary AI gateway:
CAIMEX API.
Layer 6 — Delivery and monitoring
Responsibilities:
	•	Alerts.
	•	Notifications.
	•	Reports.
	•	Data freshness.
	•	Job monitoring.
	•	System health.
	•	Usage tracking.
	•	Audit and performance monitoring.
The architecture must keep these layers logically separate while allowing them to exchange structured data through documented interfaces.
2.1 Recommended deployment structure
Use the existing development preferences and avoid unnecessary infrastructure.
Component	Deployment
Frontend	Cloudflare Pages
Authentication	Supabase Auth
Operational database	Supabase PostgreSQL
Spatial database	PostgreSQL + PostGIS
Vector search	pgvector
File and raster storage	Cloudflare R2
TypeScript application services	Existing backend/API environment
Python geospatial worker	Separate containerised worker
AI gateway	CAIMEX
External satellite discovery	Copernicus Data Space APIs
Processing orchestration	Database-backed jobs and worker queue
Important:
Cloudflare Pages is a frontend hosting environment. Do not attempt to run large GDAL, Rasterio or InSAR workloads inside frontend functions.
The Python geospatial worker must run in an environment that supports native geospatial dependencies, sufficient memory and longer-running background tasks.
Do not introduce Kubernetes, Kafka, a distributed microservice fleet or multiple databases merely to make the architecture look sophisticated.
Start with modular services and a reliable job queue. Scale only when actual workload justifies it.
 
⸻
 
PART III — MINE KNOWLEDGE AND DATA MODEL
3. The mine hierarchy
SIMORA must represent a mine as a structured geographical and operational environment.
The hierarchy is:
Organisation
  |
  +-- Mine
        |
        +-- Mine boundary
        |
        +-- Monitoring zones
        |      |
        |      +-- Assets
        |      +-- Observations
        |      +-- Measurements
        |      +-- Events
        |      +-- Inspections
        |
        +-- Environmental features
        |
        +-- Satellite observations
        |
        +-- Historical baselines
        |
        +-- Documents
        |
        +-- Risk assessments
        |
        +-- Corrective actions
3.1 Organisation
An organisation represents the commercial account.
Attributes:
	•	Organisation ID.
	•	Registered name.
	•	Organisation type.
	•	Registration information.
	•	Subscription.
	•	Account status.
	•	Authorised members.
	•	Registered mines.
	•	Billing information.
	•	Audit history.
3.2 Mine
A mine is an independently monitored environment.
Required attributes:
	•	Mine ID.
	•	Organisation ID.
	•	Name.
	•	Country.
	•	Province or region.
	•	Coordinates.
	•	Mine boundary.
	•	Mine type.
	•	Commodity.
	•	Operational status.
	•	Licence reference.
	•	Verification status.
	•	Monitoring configuration.
	•	Creation date.
	•	Last data update.
Support multiple commodities and extraction methods.
3.3 Mine classification
Extraction classifications:
	•	Open-pit.
	•	Underground.
	•	Alluvial.
	•	Placer.
	•	Quarry.
	•	Other recognised extraction methods.
Commodity classifications:
	•	Gold.
	•	Platinum group metals.
	•	Lithium.
	•	Nickel.
	•	Copper.
	•	Chrome.
	•	Coal.
	•	Diamonds.
	•	Iron ore.
	•	Other minerals.
Do not assume a mine’s commodity determines its complete risk profile.
3.4 Mine zones
Each mine must support multiple independently monitored geographical zones.
Initial classifications:
	•	Extraction.
	•	Underground infrastructure.
	•	Geotechnical monitoring.
	•	Tailings and waste.
	•	Water management.
	•	Processing and plant.
	•	Transportation and access.
	•	Storage and material handling.
	•	Environmental buffer.
	•	Administrative and support.
A zone must have a valid spatial geometry and an explicit relationship to its parent mine.
3.5 Physical assets
Assets must be independently identifiable.
Examples:
	•	Pit.
	•	Pit wall.
	•	Highwall.
	•	Shaft.
	•	Mine portal.
	•	Tailings storage facility.
	•	Waste rock dump.
	•	Embankment.
	•	Stockpile.
	•	Retention pond.
	•	River.
	•	Drainage channel.
	•	Processing plant.
	•	Access road.
	•	Conveyor.
	•	Building.
Record whether an asset is:
	•	Imported.
	•	Manually registered.
	•	Automatically detected.
	•	AI-suggested.
	•	Human-verified.
AI-suggested assets must not automatically become verified mine infrastructure.
 
⸻
 
PART IV — DATA SOURCES AND INGESTION
4. Source strategy
SIMORA must use a multi-source data architecture.
No single satellite dataset can adequately describe every relevant mine condition.
4.1 Primary Earth observation sources
Sentinel-1 SAR
Purpose:
	•	Radar observations.
	•	Surface change analysis.
	•	Flood and water extent analysis.
	•	Advanced deformation analysis using suitable SLC data.
Sentinel-2 optical
Purpose:
	•	Vegetation.
	•	Surface reflectance.
	•	Land-cover changes.
	•	Surface disturbance.
	•	Water-related indices.
	•	Environmental monitoring.
Digital Elevation Models
Purpose:
	•	Elevation.
	•	Terrain slope.
	•	Aspect.
	•	Curvature.
	•	Drainage.
	•	Catchment analysis.
	•	Terrain context.
NASA GPM IMERG
Purpose:
	•	Regional rainfall estimates.
	•	Rainfall accumulation.
	•	Temporal precipitation patterns.
	•	Antecedent rainfall context.
Local mine data
Purpose:
	•	Inspection observations.
	•	Ground measurements.
	•	Rain gauges.
	•	Survey results.
	•	Water levels.
	•	Geotechnical instruments.
	•	Operational records.
4.2 Satellite data discovery
Primary satellite access should use the Copernicus Data Space Ecosystem.
Official access:
https://dataspace.copernicus.eu/
Relevant APIs include:
	•	STAC.
	•	OData.
	•	Sentinel Hub Catalog API.
	•	openEO.
Use STAC-compatible discovery where practical.
A mine registration should trigger a discovery workflow:
	1.	Validate the mine boundary.
	2.	Query observations intersecting the boundary.
	3.	Filter by dataset and observation period.
	4.	Apply sensor-specific quality filtering.
	5.	Identify relevant assets.
	6.	Retrieve only the necessary spatial subset.
	7.	Register the source observation.
	8.	Schedule processing.
Do not download entire satellite scenes simply because they intersect a mine.
Use remote access, cloud processing or spatially restricted retrieval whenever possible.
4.3 STAC
Use STAC to standardise observation discovery and metadata.
Store:
	•	Collection ID.
	•	Item ID.
	•	Acquisition time.
	•	Geometry.
	•	Bounding box.
	•	Sensor.
	•	Product type.
	•	Processing level.
	•	Asset references.
	•	Relevant quality metadata.
	•	Original source URL.
The STAC identifier must remain associated with every derived measurement.
4.4 Cloud Optimized GeoTIFF
Use Cloud Optimized GeoTIFF for suitable raster outputs.
COG supports efficient partial reads through tiled imagery, overviews and HTTP range requests.
Store:
	•	Original source reference.
	•	Derived raster reference.
	•	CRS.
	•	Bounds.
	•	Resolution.
	•	No-data value.
	•	Band metadata.
	•	Processing version.
	•	Creation timestamp.
Do not put large raster files directly into PostgreSQL.
4.5 Source registry
Create a central source registry.
Every source must have:
	•	Source ID.
	•	Provider.
	•	Dataset.
	•	Collection.
	•	Access method.
	•	Spatial resolution.
	•	Temporal resolution.
	•	Units.
	•	Coverage.
	•	Update frequency.
	•	Licensing conditions.
	•	Known limitations.
	•	Last successful ingestion.
	•	Availability status.
The application must be able to distinguish unavailable data from data that simply has no detected anomaly.
 
⸻
 
PART V — SCIENTIFIC PROCESSING ENGINE
5. Processing architecture
The geospatial engine must be independent of the user interface.
Its purpose is to convert external observations into reproducible scientific measurements.
The processing workflow:
Source discovery
      |
      v
Metadata validation
      |
      v
Spatial and temporal filtering
      |
      v
Data retrieval
      |
      v
Preprocessing
      |
      v
Quality assessment
      |
      v
Scientific calculation
      |
      v
Spatial aggregation
      |
      v
Historical comparison
      |
      v
Derived measurements
      |
      v
Evidence registration
Every processing operation must produce a record.
5.1 Core geospatial tools
Use the following where appropriate:
Tool	Purpose
GDAL	Raster conversion, reprojection, clipping and geospatial operations
Rasterio	Python raster access and processing
GeoPandas	Vector data manipulation
Shapely	Geometry operations
PyProj	Coordinate transformations
NumPy	Numerical calculations
SciPy	Statistical and scientific processing
Xarray	Multidimensional geospatial datasets
Dask	Parallel processing of larger datasets
scikit-image	Image processing and change detection
PDAL	Point-cloud processing where required
Avoid installing every tool immediately.
Implement only the dependencies required by the active processing workflows.
5.2 Raster preprocessing
Before scientific calculations, the pipeline must validate:
	•	CRS.
	•	Spatial resolution.
	•	Raster dimensions.
	•	Band definitions.
	•	No-data values.
	•	Data type.
	•	Scale and offset.
	•	Acquisition timestamp.
	•	Processing level.
	•	Spatial alignment.
Where multiple images are compared, ensure they are appropriately aligned.
Do not subtract rasters with different spatial grids and present the result as a valid temporal difference.
Use appropriate resampling methods:
	•	Continuous variables: bilinear or cubic where justified.
	•	Categorical masks: nearest-neighbour.
	•	Probability or quality layers: appropriate method based on semantics.
Preserve original data and create derived products separately.
5.3 Optical processing
For Sentinel-2:
	•	Prefer Level-2A surface reflectance for surface analysis.
	•	Apply appropriate cloud and cloud-shadow masking.
	•	Exclude invalid and saturated pixels.
	•	Respect band-specific spatial resolution.
	•	Normalise reflectance scaling correctly.
	•	Record the processing parameters.
Do not calculate indices from raw digital numbers without applying the correct scaling and processing conventions.
NDVI
[ NDVI=\frac{NIR-Red}{NIR+Red} ]
For Sentinel-2:
	•	NIR: commonly Band 8 at 10 m.
	•	Red: Band 4 at 10 m.
Purpose:
	•	Vegetation condition.
	•	Vegetation loss.
	•	Reclamation monitoring.
	•	Environmental change.
NDWI
For the McFeeters formulation:
[ NDWI=\frac{Green-NIR}{Green+NIR} ]
For Sentinel-2:
	•	Green: Band 3.
	•	NIR: Band 8.
This formulation is useful for certain open-water detection applications.
Do not confuse it with the Gao vegetation-water formulation or other modified water indices.
Modified NDWI
[ MNDWI=\frac{Green-SWIR}{Green+SWIR} ]
For Sentinel-2:
	•	Green: Band 3.
	•	SWIR: Band 11.
MNDWI can improve certain water extraction tasks, particularly where built surfaces interfere with conventional NDWI.
Resample appropriately because SWIR bands have different native spatial resolution.
NBR
[ NBR=\frac{NIR-SWIR2}{NIR+SWIR2} ]
NBR is useful for certain disturbance and burn-severity applications.
Do not automatically interpret it as a universal mining disturbance index.
Index quality rules
For every index:
	•	Protect against zero denominators.
	•	Propagate no-data values.
	•	Apply quality masks.
	•	Retain band definitions.
	•	Record scaling.
	•	Record spatial resolution.
	•	Record processing version.
	•	Retain the original source observation.
5.4 Optical change detection
Calculate temporal differences:
[ \Delta NDVI=NDVI_t-NDVI_{baseline} ]
[ \Delta NDWI=NDWI_t-NDWI_{baseline} ]
These are useful measurements, but must not be interpreted in isolation.
Account for:
	•	Seasonal vegetation cycles.
	•	Cloud contamination.
	•	Acquisition differences.
	•	Sensor conditions.
	•	Agricultural activity.
	•	Mine operational changes.
	•	Local land-cover variation.
Implement spatial change masks and area calculations.
For each zone, calculate:
	•	Valid pixel count.
	•	Total expected pixel count.
	•	Coverage percentage.
	•	Median change.
	•	Mean change.
	•	Percentile change.
	•	Area affected.
	•	Spatial concentration.
	•	Change distribution.
A small but highly concentrated change may be more important than a large, diffuse change.
 
⸻
 
PART VI — RADAR AND GROUND DEFORMATION INTELLIGENCE
6. Sentinel-1 processing
Sentinel-1 SAR is particularly valuable because radar acquisition is not dependent on daylight and can operate through cloud cover.
However, radar data are not automatically direct measurements of ground stability.
SIMORA must implement radar processing in stages.
6.1 GRD processing
Sentinel-1 GRD is suitable for several surface observation workflows.
Potential processing:
	•	Radiometric calibration.
	•	Thermal noise removal where appropriate.
	•	Orbit correction.
	•	Speckle handling.
	•	Terrain correction.
	•	Backscatter analysis.
	•	Temporal backscatter comparison.
	•	Water extent analysis.
	•	Surface change indicators.
Typical backscatter comparisons:
[ \Delta \sigma^0=\sigma^0_t-\sigma^0_{baseline} ]
For certain analyses, use logarithmic decibel values:
[ \sigma^0_{dB}=10\log_{10}(\sigma^0_{linear}) ]
Ensure comparisons use compatible acquisition modes, polarisation, geometry and processing.
GRD backscatter change must not be labelled as direct vertical ground displacement.
6.2 SLC and InSAR
Advanced deformation monitoring requires suitable Sentinel-1 SLC observations.
The processing workflow may include:
	1.	SLC acquisition selection.
	2.	Orbit information.
	3.	Co-registration.
	4.	Interferogram generation.
	5.	Topographic phase removal.
	6.	Filtering.
	7.	Phase unwrapping.
	8.	Atmospheric error consideration.
	9.	Geocoding.
	10.	Quality assessment.
	11.	Time-series analysis.
Relevant techniques:
	•	Differential InSAR.
	•	Persistent Scatterer InSAR.
	•	Small Baseline Subset InSAR.
	•	Multi-temporal interferometry.
Do not attempt to create an advanced deformation product by simply subtracting two GRD images.
6.3 InSAR quality and limitations
InSAR interpretation must account for:
	•	Temporal decorrelation.
	•	Spatial decorrelation.
	•	Atmospheric delay.
	•	Orbital errors.
	•	Phase-unwrapping errors.
	•	Vegetation.
	•	Surface disturbance.
	•	Acquisition geometry.
	•	Layover.
	•	Shadow.
	•	Line-of-sight sensitivity.
A radar measurement generally represents displacement along the radar line of sight.
It is not automatically equivalent to vertical movement.
Multiple viewing geometries or independent ground measurements may be needed to resolve movement components.
6.4 Processing strategy
For the initial product, do not attempt to build a full production-grade InSAR processing cluster.
Evaluate established processing services and libraries.
An appropriate initial option is ASF HyP3, which provides on-demand Sentinel-1 InSAR processing.
Reference:
https://hyp3-docs.asf.alaska.edu/
Use its outputs only after reviewing their quality indicators and limitations.
The architecture must permit a future internally managed InSAR pipeline.
6.5 Ground stability intelligence
The platform must distinguish:
	•	Surface displacement measurement.
	•	Deformation anomaly.
	•	Persistent movement pattern.
	•	Potential geotechnical concern.
	•	Engineering assessment.
These are not interchangeable.
For example:
A repeated displacement signal may warrant geotechnical inspection.
It does not independently prove that a pit wall or underground excavation is about to collapse.
Never claim underground stability is being directly observed through optical satellite imagery.
 
⸻
 
PART VII — TERRAIN, WATER AND ENVIRONMENTAL ANALYSIS
7. Terrain intelligence
Use suitable DEM datasets to derive:
	•	Elevation.
	•	Slope.
	•	Aspect.
	•	Curvature.
	•	Flow direction.
	•	Flow accumulation.
	•	Drainage networks.
	•	Catchment boundaries.
	•	Topographic wetness indicators where appropriate.
Slope
For a DEM elevation surface (z):
[ Slope=\arctan\left(\sqrt{ \left(\frac{\partial z}{\partial x}\right)^2+ \left(\frac{\partial z}{\partial y}\right)^2 }\right) ]
Convert to degrees where required.
Curvature
Use terrain derivatives to estimate local convexity and concavity.
Do not present curvature as a standalone failure predictor.
Drainage analysis
Use hydrological conditioning and flow-routing methods.
Possible methods:
	•	D8.
	•	D-infinity.
	•	Flow accumulation.
	•	Catchment delineation.
Select an appropriate method based on terrain resolution and the analytical objective.
Terrain-derived drainage must be validated against known waterways where possible.
7.1 Water intelligence
Monitor:
	•	Surface-water extent.
	•	Water-body expansion.
	•	Water-body contraction.
	•	Water proximity to mine assets.
	•	Drainage changes.
	•	Rainfall accumulation.
	•	Catchment context.
	•	Flood exposure indicators.
Use multiple data sources where possible.
A water mask from Sentinel-2 may be unavailable during cloud cover.
SAR can provide additional observations, but radar water detection also has limitations depending on surface conditions, wind, vegetation and geometry.
7.2 Rainfall intelligence
Use GPM IMERG for regional rainfall context.
Potential measurements:
	•	Daily rainfall accumulation.
	•	Seven-day accumulation.
	•	Thirty-day accumulation.
	•	Antecedent rainfall.
	•	Seasonal comparison.
	•	Rainfall anomaly.
For accumulated rainfall:
[ P_{n}=\sum_{i=1}^{n}p_i ]
Use local rainfall instruments where available.
GPM’s spatial resolution is not sufficient to represent every mine asset independently.
Do not label regional precipitation estimates as direct measurements at an individual pit wall.
7.3 Environmental intelligence
Monitor:
	•	Vegetation change.
	•	Water-body change.
	•	Surface disturbance.
	•	Exposed soil.
	•	Land-cover transitions.
	•	Reclamation progress.
	•	Environmental buffer changes.
	•	Possible encroachment.
Where a change is detected, calculate the spatial area affected and retain its location.
Do not infer pollution concentration from satellite colour changes alone.
Satellite imagery can provide environmental indicators, not laboratory measurements of chemical contamination.
 
⸻
 
PART VIII — MINE INTELLIGENCE TAXONOMY
8. Intelligence categories
Build a consistent classification system across the application.
Category A — Ground stability and geotechnical intelligence
	•	Surface displacement.
	•	Deformation trends.
	•	Subsidence indicators.
	•	Slope movement indicators.
	•	Pit wall changes.
	•	Excavation geometry.
	•	Terrain changes.
	•	Tailings deformation indicators.
Category B — Hydrological intelligence
	•	Surface-water extent.
	•	Water accumulation.
	•	Drainage changes.
	•	Rainfall accumulation.
	•	Flood exposure.
	•	Water proximity to assets.
	•	Catchment context.
Category C — Environmental intelligence
	•	Vegetation condition.
	•	Vegetation loss.
	•	Land-cover changes.
	•	Surface disturbance.
	•	Reclamation progress.
	•	Environmental buffer changes.
	•	Water-body changes.
Category D — Operational intelligence
	•	Excavation expansion.
	•	Surface disturbance.
	•	Stockpile footprint changes.
	•	Access changes.
	•	Operational footprint.
	•	Infrastructure development.
Category E — Infrastructure intelligence
	•	Building footprint changes.
	•	Road changes.
	•	Facility proximity to hazards.
	•	Infrastructure expansion.
	•	Structural surface indicators.
Category F — Climate intelligence
	•	Rainfall.
	•	Temperature.
	•	Heat exposure.
	•	Drought.
	•	Seasonal variation.
	•	Severe weather context.
Category G — Compliance and documentary intelligence
	•	Licence records.
	•	Environmental permits.
	•	Inspection reports.
	•	Safety records.
	•	Incident reports.
	•	Rehabilitation plans.
	•	Operational procedures.
Category H — Human and instrumentation intelligence
	•	Site inspections.
	•	Ground survey records.
	•	Piezometer readings.
	•	Water levels.
	•	Rain gauge measurements.
	•	Crack observations.
	•	Instrument readings.
	•	Safety incidents.
Each category must have its own data requirements, quality rules, analytical methods and display priorities.
Do not use one universal risk formula across all categories.
 
⸻
 
PART IX — HISTORICAL INTELLIGENCE AND ANALYTICS
9. Historical baselines
SIMORA must understand what is normal for each relevant mine, zone and asset.
Build mine-specific historical baselines.
For each metric, retain:
	•	Mean.
	•	Median.
	•	Standard deviation.
	•	Median absolute deviation.
	•	Minimum.
	•	Maximum.
	•	Percentiles.
	•	Seasonal distribution.
	•	Observation count.
	•	Valid coverage.
	•	Baseline period.
	•	Sensor and processing versions.
Do not use a mine-wide baseline when a zone-specific baseline is more appropriate.
Where data are insufficient, use a provisional baseline and communicate that limitation.
9.1 Robust anomaly detection
For a measurement series:
[ MAD=median(|x_i-median(x)|) ]
A robust standardised anomaly score:
[ Z_r=\frac{0.6745(x-median(x))}{MAD} ]
Handle zero or near-zero MAD safely.
Do not assume every measurement follows a normal distribution.
For non-normal or seasonal data, use appropriate empirical distributions and seasonal baselines.
9.2 Change detection methods
Implement a selection of methods:
Temporal difference
[ \Delta X=X_t-X_{baseline} ]
Relative change
[ \Delta X_{%}= \frac{X_t-X_{baseline}}{|X_{baseline}|+\epsilon}\times100 ]
Use relative change only when the denominator is meaningful.
CUSUM
Use cumulative deviations to identify sustained changes.
Change-point detection
Evaluate whether the statistical behaviour of a series has changed.
Spatial change detection
Compare corresponding geographical regions and identify concentrated changes.
Multi-temporal analysis
Determine whether a change is isolated, repeated or persistent.
Use the method best suited to the variable.
Do not apply every algorithm to every dataset simply because it is available.
9.3 Spatial aggregation
Calculate measurements at several levels:
	1.	Pixel or raster cell.
	2.	Asset.
	3.	Zone.
	4.	Mine.
	5.	Surrounding environment.
For every aggregation retain:
	•	Mean.
	•	Median.
	•	Percentiles.
	•	Area affected.
	•	Valid pixel count.
	•	Expected pixel count.
	•	Coverage percentage.
	•	Spatial distribution.
	•	Localised high-severity areas.
Mine-wide averages must never conceal localised changes.
9.4 Forecasting
Forecasting must be introduced only when a dataset has sufficient temporal coverage and a validated forecasting method.
Potential methods:
	•	Seasonal decomposition.
	•	Exponential smoothing.
	•	ARIMA-family models.
	•	State-space models.
	•	Bayesian time-series models.
	•	Gradient-boosted models using appropriate engineered features.
Use different models for different variables.
Do not produce a collapse prediction from a few satellite observations.
For each forecast, store:
	•	Forecast target.
	•	Forecast horizon.
	•	Model version.
	•	Training period.
	•	Input variables.
	•	Prediction.
	•	Prediction interval.
	•	Validation metrics.
	•	Data limitations.
Distinguish a forecast from an observed measurement.
 
⸻
 
PART X — RISK AND INTELLIGENCE ENGINE
10. Anomaly is not risk
SIMORA must maintain separate records for:
Record	Meaning
Observation	Source measurement
Derived metric	Scientifically calculated variable
Change	Difference between measurements
Anomaly	Deviation from a baseline
Hazard indicator	Evidence potentially related to harm
Exposure	People, assets or activities potentially affected
Risk assessment	Structured evaluation of likelihood and consequence
Alert	Communication requiring attention
Incident	Reported real-world event
10.1 Risk model structure
Each risk model must define:
	•	Risk category.
	•	Input variables.
	•	Units.
	•	Required data.
	•	Normalisation.
	•	Weighting rationale.
	•	Thresholds.
	•	Missing-data behaviour.
	•	Uncertainty.
	•	Validation evidence.
	•	Version.
	•	Limitations.
A general conceptual framework is:
[ R=f(H,E,V,Q) ]
Where:
	•	(H) = hazard evidence.
	•	(E) = exposure.
	•	(V) = vulnerability.
	•	(Q) = evidence quality and uncertainty.
Do not invent universal weights.
A hydrological assessment, ground movement assessment and environmental assessment require different analytical structures.
10.2 Multi-source evidence fusion
Combine relevant observations only when they are scientifically compatible.
Example: a rainfall-related ground exposure assessment may consider:
	•	Recent rainfall.
	•	Historical rainfall.
	•	Terrain slope.
	•	Drainage proximity.
	•	Ground movement observations.
	•	Mine asset location.
	•	Inspection records.
The engine must account for:
	•	Different measurement scales.
	•	Different temporal resolution.
	•	Spatial resolution.
	•	Missing data.
	•	Conflicting observations.
	•	Correlated variables.
	•	Evidence quality.
Do not count multiple correlated indicators as independent evidence.
10.3 Event generation
Create an intelligence event when an evaluated condition meets a defined event rule.
An event must include:
	•	Event ID.
	•	Mine ID.
	•	Zone ID.
	•	Asset IDs.
	•	Category.
	•	Severity.
	•	Detection time.
	•	Observation period.
	•	Supporting measurements.
	•	Detection method.
	•	Confidence and uncertainty.
	•	Explanation.
	•	Verification recommendation.
	•	Review status.
	•	Resolution status.
Event lifecycle
DETECTED
   |
   v
AWAITING_VALIDATION
   |
   +----> DISMISSED
   |
   v
VALIDATED
   |
   v
UNDER_REVIEW
   |
   v
ACTION_REQUIRED
   |
   v
ACTION_IN_PROGRESS
   |
   v
RESOLVED
Allow reopening when new evidence warrants it.
Retain dismissed events and their reasons.
Never erase historical event records merely because a warning was resolved.
10.4 Priority classification
Use configurable categories:
	•	Informational.
	•	Monitor.
	•	Attention.
	•	High priority.
	•	Critical review.
These labels represent SIMORA’s monitoring and review priorities.
They are not independent engineering certifications.
Every priority classification must have an explanation and supporting evidence.
 
⸻
 
PART XI — DATA QUALITY, UNCERTAINTY AND PROVENANCE
11. Unified observation model
Every source observation and derived measurement must be represented consistently.
Core fields:
{
  "id": "uuid",
  "organisation_id": "uuid",
  "mine_id": "uuid",
  "zone_id": "uuid",
  "asset_id": "uuid",
  "observation_type": "surface_deformation",
  "category": "ground_stability",
  "source_type": "satellite",
  "source_id": "source_identifier",
  "observed_at": "2026-12-04T08:00:00Z",
  "ingested_at": "2026-12-04T09:00:00Z",
  "value": null,
  "unit": "mm",
  "quality_status": "pending_validation",
  "processing_version": null,
  "evidence_reference": null,
  "metadata": {}
}
The schema must distinguish observation time, ingestion time and processing time.
Never replace missing values with zero.
11.1 Quality framework
Use these states:
Status	Meaning
VERIFIED	Independently validated
ACCEPTABLE	Meets configured requirements
LIMITED	Usable with important limitations
INSUFFICIENT	Cannot support the intended analysis
INVALID	Failed validation
PENDING	Not yet assessed
Evaluate:
	•	Source quality.
	•	Spatial accuracy.
	•	Temporal relevance.
	•	Measurement validity.
	•	Processing quality.
	•	Coverage completeness.
	•	Interpretation confidence.
Do not compress all quality dimensions into an unexplained confidence percentage.
11.2 Evidence lineage
Every derived result must be traceable.
Example:
Original satellite observation
       |
       v
Preprocessing job
       |
       v
Derived raster
       |
       v
Scientific measurement
       |
       v
Historical comparison
       |
       v
Anomaly detection
       |
       v
Risk assessment
       |
       v
Intelligence event
       |
       v
Human review
       |
       v
Corrective action
Implement explicit database relationships.
Do not store provenance only as an AI-generated paragraph.
11.3 Data freshness
Track:
	•	Latest observation.
	•	Latest ingestion.
	•	Latest successful processing.
	•	Expected refresh.
	•	Coverage.
	•	Valid observations.
	•	Missing observations.
	•	Failed processing jobs.
The interface must distinguish:
	•	No detected anomaly.
	•	No recent observation.
	•	Insufficient coverage.
	•	Provider unavailable.
	•	Processing failed.
	•	Monitoring suspended.
A lack of warnings is not proof of safety.
 
⸻
 
PART XII — BACKGROUND PROCESSING AND PERFORMANCE
12. Job architecture
All significant geospatial processing must run asynchronously.
Create a job record with:
	•	Job ID.
	•	Organisation ID.
	•	Mine ID.
	•	Job type.
	•	Input references.
	•	Processing parameters.
	•	Algorithm version.
	•	Priority.
	•	Status.
	•	Started time.
	•	Completed time.
	•	Retry count.
	•	Error information.
	•	Output references.
Statuses:
	•	QUEUED.
	•	RUNNING.
	•	SUCCEEDED.
	•	FAILED.
	•	CANCELLED.
	•	RETRYING.
12.1 Idempotency
The same source observation and processing version must not create duplicate authoritative outputs.
Use deterministic processing keys based on:
	•	Source identifiers.
	•	Mine or zone scope.
	•	Processing parameters.
	•	Algorithm version.
12.2 Incremental processing
When a new satellite observation arrives:
	1.	Discover the new observation.
	2.	Check whether it already exists.
	3.	Validate metadata.
	4.	Process only required spatial data.
	5.	Generate new measurements.
	6.	Update affected aggregates.
	7.	Re-evaluate relevant historical comparisons.
	8.	Re-evaluate active events.
	9.	Publish updated intelligence.
Do not reprocess the entire mine history unnecessarily.
When an algorithm changes, create a new version rather than silently overwriting previous results.
12.3 Performance techniques
Implement:
	•	Spatial clipping.
	•	Temporal filtering.
	•	Raster window reads.
	•	Tiled processing.
	•	Parallel execution where justified.
	•	Intermediate caching.
	•	Reusable derived products.
	•	Lazy computation where beneficial.
	•	Job checkpointing.
	•	Retry support.
	•	Database indexes.
	•	Spatial indexes.
	•	Appropriate data retention.
Use Dask only when the workload justifies it.
A hackathon implementation does not need an unnecessary distributed compute cluster.
 
⸻
 
PART XIII — DATABASE AND BACKEND
13. Database architecture
Use Supabase PostgreSQL as the authoritative application database.
Enable PostGIS.
Enable pgvector.
Use PostgreSQL full-text search.
Use object storage for large files.
13.1 Organisation and access tables
	•	organisations
	•	organisation_members
	•	organisation_roles
	•	mines
	•	mine_members
	•	mine_licences
	•	mine_verification_records
13.2 Spatial tables
	•	mine_boundaries
	•	mine_zones
	•	mine_assets
	•	environmental_features
	•	monitoring_areas
13.3 Source and ingestion tables
	•	data_sources
	•	source_collections
	•	source_observations
	•	ingestion_jobs
	•	ingestion_logs
	•	source_quality_reports
13.4 Scientific processing tables
	•	processing_jobs
	•	processing_versions
	•	processing_inputs
	•	processing_outputs
	•	derived_measurements
	•	raster_products
	•	vector_products
13.5 Historical intelligence tables
	•	metric_definitions
	•	metric_observations
	•	historical_baselines
	•	spatial_aggregates
	•	change_detections
	•	anomaly_records
13.6 Risk and event tables
	•	risk_models
	•	risk_assessments
	•	intelligence_events
	•	event_evidence
	•	event_reviews
	•	event_status_history
	•	corrective_actions
13.7 Human and document tables
	•	inspections
	•	inspection_measurements
	•	instrument_records
	•	documents
	•	document_versions
	•	document_extractions
	•	document_entity_links
13.8 Provenance and audit
	•	evidence_lineage
	•	data_quality_assessments
	•	model_execution_records
	•	audit_logs
Use UUIDs, foreign keys, unique constraints, timestamps, numeric measurement types and appropriate indexes.
Use PostGIS geometry types with explicit SRIDs.
Use spatial indexes on relevant geometry columns.
Do not store raster pixels as individual database rows.
13.9 Suggested service structure
src/
  modules/
    authentication/
    organisations/
    subscriptions/
    mine-registration/
    mine-verification/
    mines/
    mine-zones/
    mine-assets/
    data-sources/
    satellite-ingestion/
    observation-catalog/
    geospatial-processing/
    metric-engine/
    historical-intelligence/
    anomaly-detection/
    risk-engine/
    intelligence-events/
    inspections/
    documents/
    evidence-lineage/
    ask-simora/
    reporting/
    notifications/
    audit/
Keep modules independently testable.
Do not create a large collection of empty service files merely to imitate microservices.
13.10 API responsibilities
GET    /api/mines
POST   /api/mines
GET    /api/mines/:mineId

GET    /api/mines/:mineId/zones
POST   /api/mines/:mineId/zones

GET    /api/mines/:mineId/assets
POST   /api/mines/:mineId/assets

GET    /api/mines/:mineId/observations
GET    /api/mines/:mineId/metrics

GET    /api/mines/:mineId/history
GET    /api/mines/:mineId/events

GET    /api/events/:eventId
GET    /api/events/:eventId/evidence

POST   /api/mines/:mineId/inspections
POST   /api/mines/:mineId/documents

GET    /api/mines/:mineId/data-status
POST   /api/mines/:mineId/analysis-jobs
Adapt endpoint conventions to the existing backend.
Every endpoint must enforce authentication, organisation scope, mine membership and role permissions.
 
⸻
 
PART XIV — SECURITY AND MULTI-TENANCY
14. Mine information security
Mining information is commercially sensitive.
SIMORA must protect:
	•	Mine boundaries.
	•	Operational zones.
	•	Licence documentation.
	•	Safety reports.
	•	Inspection records.
	•	Ground measurements.
	•	Environmental records.
	•	Operational intelligence.
	•	Generated reports.
Use Supabase Auth and PostgreSQL RLS.
Rules:
	1.	Every mine must have an explicit organisation relationship.
	2.	Users require active membership or an explicitly authorised relationship.
	3.	API requests must validate mine access independently of frontend state.
	4.	Storage access must enforce the same tenant boundaries.
	5.	Background jobs must have explicit organisation and mine scope.
	6.	AI retrieval must apply permission filters before model execution.
	7.	Service-role secrets must never enter frontend code.
	8.	Generated documents must not include unauthorised mine information.
	9.	Privileged access must be logged.
	10.	Mine verification must not automatically grant all employees access.
Create automated cross-tenant security tests.
This is release-blocking.
 
⸻
 
PART XV — DOCUMENT INTELLIGENCE
15. Mine document processing
SIMORA must allow authorised users to upload mine-related documents and use them as structured knowledge sources.
Supported categories:
	•	Licence documentation.
	•	Environmental reports.
	•	Geotechnical reports.
	•	Safety documentation.
	•	Inspection reports.
	•	Incident records.
	•	Rehabilitation plans.
	•	Water management plans.
	•	Operational procedures.
	•	Survey documents.
15.1 Extraction pipeline
Document upload
      |
      v
File validation
      |
      v
Secure storage
      |
      v
Text and table extraction
      |
      v
Page reference preservation
      |
      v
Entity extraction
      |
      v
Document classification
      |
      v
Human verification where necessary
      |
      v
Search indexing
      |
      v
Mine knowledge relationships
Evaluate these open-source tools:
	•	Docling.
	•	Apache Tika.
	•	Unstructured.
	•	OCRmyPDF.
	•	Tesseract.
Preserve page references.
Scanned documents, handwritten records and complex tables must be flagged when extraction quality is uncertain.
A document-derived claim must retain its original document and page reference.
 
⸻
 
PART XVI — AI ARCHITECTURE AND CAIMEX INTEGRATION
16. CAIMEX is the primary AI gateway
SIMORA must use the CAIMEX API for its AI-powered features.
This is a specific implementation requirement for the Econet E-Novate Hackathon.
Official documentation:
https://api.caimex.ai/
CAIMEX supports OpenAI-compatible and Anthropic-compatible interfaces.
For the initial SIMORA implementation, use the OpenAI-compatible Chat Completions interface.
Base URL:
https://api.caimex.ai/v1
Endpoint:
POST /chat/completions
Model discovery:
GET /models
Use the model catalogue to discover available models and their capabilities.
Do not hardcode an assumed model catalogue.
Do not assume that every publicly listed model is available to the project’s API key.
16.1 Server-side configuration
Store the key as a server-side secret:
CAIMEX_API_KEY
Never use:
VITE_CAIMEX_API_KEY
Never expose the key in browser JavaScript, public environment variables, frontend bundles or client-visible configuration.
For a Cloudflare Worker:
npx wrangler secret put CAIMEX_API_KEY
Use the correct secret-management mechanism for whichever backend environment hosts the AI service.
16.2 Model selection
Support:
	•	Explicit model selection.
	•	Model capability discovery.
	•	Configurable routing.
	•	Fallback models.
	•	Cost and latency monitoring.
	•	Model execution records.
caimex/auto can be evaluated for automatic routing.
However, do not use automatic routing blindly for every task.
For reproducible evaluations, record the actual served model and routing metadata.
16.3 Provider abstraction
Even though CAIMEX is the required initial gateway, implement a provider interface.
Conceptually:
interface AIProvider {
  generate(input: AIRequest): Promise<AIResponse>;
  stream(input: AIRequest): AsyncIterable<AIStreamChunk>;
  listModels(): Promise<AIModel[]>;
}
Implement CAIMEX as the initial provider.
The architecture may support other providers later, but all hackathon AI requests must use CAIMEX unless a specific test explicitly documents another provider.
Do not allow an accidental direct OpenAI or Anthropic SDK configuration to bypass CAIMEX.
16.4 AI orchestration
Build one central orchestration service.
It must:
	1.	Receive the authenticated request.
	2.	Resolve the mine and user context.
	3.	Validate permissions.
	4.	Identify the task.
	5.	Retrieve relevant structured evidence.
	6.	Retrieve relevant documents where appropriate.
	7.	Construct a grounded prompt.
	8.	Send the request through CAIMEX.
	9.	Validate the response.
	10.	Attach evidence references.
	11.	Record model execution metadata.
	12.	Return the result.
16.5 Specialised AI capabilities
Implement specialised task configurations, not unnecessary independent chatbots.
Mine Intelligence Assistant
Explains current mine conditions and historical changes.
Geospatial Assistant
Explains maps, measurements, spatial relationships and observation limitations.
Ground Stability Explanation
Explains deformation observations and their technical limitations.
Environmental Assistant
Explains vegetation, water and land-cover changes.
Safety Briefing Assistant
Converts validated events into concise, actionable briefings.
Document Intelligence Assistant
Searches, summarises and analyses uploaded reports.
Report Generation Assistant
Produces structured mine reports using verified data.
Operational Assistant
Helps draft procedures, correspondence, inspection templates and action plans.
Multilingual Assistant
Supports English, Shona and isiNdebele.
All these capabilities must share the same permission-aware evidence system.
16.6 Ask SIMORA context
When a user asks a question from a mine, zone, asset, chart or event, pass the relevant context.
Example:
{
  "organisation_id": "uuid",
  "mine_id": "uuid",
  "zone_id": "uuid",
  "asset_id": null,
  "selected_metric": "surface_deformation",
  "selected_period": "last_30_days",
  "active_event_id": null,
  "user_role": "operations_manager"
}
Validate all identifiers against the authenticated user’s permissions.
Do not trust arbitrary mine IDs supplied by the browser.
16.7 Retrieval architecture
Use hybrid retrieval:
	•	Structured PostgreSQL queries.
	•	PostGIS spatial queries.
	•	PostgreSQL full-text search.
	•	pgvector semantic retrieval.
	•	Metadata filters.
	•	Reciprocal Rank Fusion where evaluation supports it.
Apply mine and organisation permissions before passing information to CAIMEX.
Vector similarity must never override access control.
16.8 AI output rules
The model must distinguish:
	•	Observed measurement.
	•	Derived measurement.
	•	Historical comparison.
	•	Statistical anomaly.
	•	Risk assessment.
	•	AI interpretation.
	•	Human-confirmed information.
	•	Unknown or unavailable information.
The AI must not:
	•	Invent satellite measurements.
	•	Calculate authoritative scientific metrics from unverified prose.
	•	Invent source references.
	•	Turn missing data into normal conditions.
	•	Claim a mine is safe.
	•	Predict a collapse without a validated model.
	•	Present an engineering opinion as a certified engineering assessment.
If evidence is insufficient, the model must say so.
 
⸻
 
PART XVII — DOCUMENTED CAIMEX TESTING
17. Hackathon integration evidence
The CAIMEX integration must be demonstrable.
It is not enough to include the API key and call a model once.
Maintain a testing record.
For each meaningful test, capture:
	•	Test ID.
	•	Date.
	•	Test objective.
	•	Task category.
	•	Prompt template version.
	•	Actual prompt.
	•	Requested model.
	•	Actual served model.
	•	Routing metadata.
	•	Actual response.
	•	Validation performed.
	•	What was changed.
	•	Failure or limitation.
	•	Final result.
Do not log API secrets.
Do not store unnecessary sensitive mine documents in diagnostic logs.
17.1 Required test example
Use a controlled demonstration dataset.
Prompt:
“Using only the supplied mine observations and historical measurements, explain why this monitoring zone was flagged. Separate measured evidence from interpretation, identify the dates and values supporting the assessment, state any data-quality limitations, and recommend what a qualified site professional should verify.”
Expected behaviour:
	•	CAIMEX receives the grounded prompt.
	•	The model explains the provided evidence.
	•	The response references the correct zone and measurements.
	•	It does not invent values.
	•	It identifies missing information.
	•	It recommends appropriate human verification.
	•	The application retains the actual model execution record.
The actual response and test outcome must be recorded after the test.
Do not present this example as a completed successful experiment until it has genuinely been run.
17.2 Failure testing
Explicitly test:
	•	Missing measurement values.
	•	Contradictory evidence.
	•	Low-quality satellite observations.
	•	An event with no supporting measurements.
	•	A question about another organisation’s mine.
	•	A request to make a definitive safety declaration.
	•	A model returning unsupported figures.
	•	A CAIMEX timeout.
	•	A provider error.
	•	A fallback model being selected.
Expected result:
SIMORA must refuse to present unsupported scientific conclusions and must identify the relevant limitation.
17.3 Model routing
Where available, record:
	•	Requested model.
	•	Served model.
	•	Routing reason.
	•	Attempt count.
	•	Latency.
	•	Usage.
	•	Error or fallback details.
Use CAIMEX routing metadata for the audit trail.
 
⸻
 
PART XVIII — NOTIFICATIONS, REPORTING AND OPERATIONS
18. Notification architecture
Notifications must be triggered by validated intelligence events and configured operational workflows.
Potential delivery:
	•	In-app notifications.
	•	Email.
	•	Push notifications when supported.
	•	Other authorised channels added later.
Notification content must contain:
	•	Mine.
	•	Zone.
	•	Event category.
	•	Priority.
	•	Detection period.
	•	Concise explanation.
	•	Evidence reference.
	•	Recommended verification.
	•	Link to the relevant event.
Do not send repeated notifications for the same unresolved event without a meaningful update.
Use deduplication and notification state.
18.1 Reporting
Support:
	•	Mine condition reports.
	•	Environmental monitoring reports.
	•	Ground movement observation reports.
	•	Water and rainfall reports.
	•	Intelligence event reports.
	•	Inspection reports.
	•	Historical comparison reports.
	•	Executive summaries.
Reports must identify:
	•	Reporting period.
	•	Mine and zone.
	•	Data sources.
	•	Measurement dates.
	•	Processing versions.
	•	Evidence references.
	•	Quality limitations.
	•	Human review status.
AI may write the explanatory narrative.
The numbers, measurements and source references must come from SIMORA’s authoritative data.
18.2 Monitoring and observability
Track:
	•	Satellite ingestion success.
	•	Processing job duration.
	•	Processing failures.
	•	API response time.
	•	Database performance.
	•	Storage usage.
	•	CAIMEX latency.
	•	CAIMEX failures.
	•	Model usage.
	•	Alert delivery.
	•	Data freshness.
Provide a system administration view for operational diagnostics.
Do not expose internal technical logs to ordinary mine users.
 
⸻
 
PART XIX — COMMERCIAL ARCHITECTURE
19. Subscription design
SIMORA is a commercial SaaS product.
The initial commercial structure should support two main service levels.
Small-scale / SME
Designed for smaller mining operations.
Advanced / Enterprise
Designed for larger and more complex mining operations.
The exact entitlements should be configured in a central subscription system.
Potential entitlement dimensions:
	•	Registered mine count.
	•	Monitoring area.
	•	Processing frequency.
	•	Historical retention.
	•	Advanced analysis.
	•	Specialist intelligence.
	•	Document processing.
	•	Reporting capacity.
	•	Authorised user count.
	•	Integration capabilities.
Do not implement artificial differences in scientific accuracy.
A smaller customer must not receive an intentionally inferior risk assessment.
Subscription limits should govern capacity, coverage, processing frequency and optional capabilities.
19.1 Mine verification
The onboarding process must support:
	1.	Organisation registration.
	2.	Subscription selection.
	3.	Account creation.
	4.	Mine registration.
	5.	Licence or permit document submission.
	6.	Verification review.
	7.	Mine access approval.
	8.	User assignment.
	9.	Monitoring activation.
Keep verification status separate from subscription status.
A paid subscription does not automatically mean a mine has been legally verified.
 
⸻
 
PART XX — DATA SECURITY, RETENTION AND GOVERNANCE
20. Security requirements
Implement:
	•	Authenticated APIs.
	•	Supabase RLS.
	•	Organisation-level isolation.
	•	Mine-level permissions.
	•	Signed storage access.
	•	Secret management.
	•	Audit trails.
	•	Rate limits.
	•	Input validation.
	•	File validation.
	•	Background job authorisation.
	•	AI retrieval permission checks.
Test all cross-tenant scenarios.
20.1 Data retention
Retention must distinguish:
	•	Original source references.
	•	Downloaded source products.
	•	Derived raster products.
	•	Scientific measurements.
	•	Historical baselines.
	•	Intelligence events.
	•	Documents.
	•	Audit records.
Define retention policies based on commercial, legal, operational and storage requirements.
Do not delete evidence supporting unresolved events simply to reduce storage costs.
20.2 Data licensing
For every external dataset, retain:
	•	Provider.
	•	Dataset identifier.
	•	Licence.
	•	Attribution requirement.
	•	Access conditions.
	•	Redistribution limitations.
Do not assume every publicly accessible dataset can be redistributed without conditions.
 
⸻
 
PART XXI — TESTING AND SCIENTIFIC VALIDATION
21. Automated testing
Create unit, integration, security and end-to-end tests.
Geometry tests
	•	Invalid polygons.
	•	Self-intersections.
	•	Empty geometries.
	•	Incorrect CRS.
	•	Overlapping zones.
	•	Assets outside mine boundaries.
	•	Distance calculations.
	•	Area calculations.
Ingestion tests
	•	Duplicate observations.
	•	Missing metadata.
	•	Invalid timestamps.
	•	Corrupt rasters.
	•	Empty coverage.
	•	Unsupported formats.
	•	Provider interruption.
	•	Retry behaviour.
Scientific tests
	•	NDVI expected values.
	•	NDWI expected values.
	•	MNDWI expected values.
	•	No-data propagation.
	•	Cloud masking.
	•	Raster alignment.
	•	Temporal comparisons.
	•	Baseline calculations.
	•	Anomaly calculations.
	•	Unit conversion.
	•	Processing reproducibility.
Use independently calculated reference values.
Risk tests
	•	Missing input variables.
	•	Conflicting evidence.
	•	Low-quality measurements.
	•	Isolated anomalies.
	•	Sustained anomalies.
	•	False positives.
	•	Event dismissal.
	•	Event reopening.
	•	Human verification.
Security tests
	•	Cross-organisation access.
	•	Forged mine identifiers.
	•	Document access.
	•	Event access.
	•	Storage access.
	•	AI retrieval leakage.
	•	Privileged API exposure.
	•	Background job scope.
CAIMEX tests
	•	Successful model call.
	•	Model discovery.
	•	Unsupported model.
	•	API timeout.
	•	Rate limit.
	•	Fallback.
	•	Invalid model response.
	•	Evidence-grounding validation.
 
⸻
 
PART XXII — IMPLEMENTATION PLAN
22. Implementation sequence
Do not build everything simultaneously.
Use the following sequence.
Stage 1 — Repository and architecture inspection
Claude Code must inspect the existing repository before changing anything.
Identify:
	•	Frontend framework.
	•	Backend architecture.
	•	Existing database.
	•	Authentication.
	•	Existing schemas.
	•	Existing API routes.
	•	Existing storage.
	•	Environment configuration.
	•	Deployment configuration.
	•	Existing dependencies.
Produce a concise implementation assessment.
Do not destroy working features or recreate existing infrastructure unnecessarily.
Stage 2 — Database and mine knowledge foundation
Implement:
	•	Organisation model.
	•	Mine model.
	•	Mine membership.
	•	Mine verification.
	•	Mine boundaries.
	•	Mine zones.
	•	Mine assets.
	•	PostGIS.
	•	RLS.
	•	Audit records.
	•	Source registry.
Acceptance:
	•	A mine can be registered.
	•	Boundaries can be stored.
	•	Zones can be created.
	•	Assets can be associated with zones.
	•	Permissions are enforced.
	•	Cross-tenant tests pass.
Stage 3 — Satellite discovery
Implement:
	•	Copernicus authentication where required.
	•	STAC discovery.
	•	Sentinel-1 discovery.
	•	Sentinel-2 discovery.
	•	Temporal filtering.
	•	Spatial filtering.
	•	Observation metadata.
	•	Ingestion jobs.
	•	Source quality records.
Acceptance:
	•	A registered mine can be used to discover intersecting observations.
	•	Source metadata is retained.
	•	Duplicate observations are prevented.
	•	Unusable observations are identified.
Stage 4 — Initial scientific processing
Implement:
	•	Sentinel-2 L2A preprocessing.
	•	NDVI.
	•	NDWI.
	•	MNDWI.
	•	Surface change indicators.
	•	Basic Sentinel-1 GRD processing.
	•	Terrain analysis.
	•	Spatial aggregation.
	•	Historical comparisons.
Acceptance:
	•	Measurements are reproducible.
	•	Units and source references are retained.
	•	Invalid inputs fail safely.
	•	Missing data remains missing.
Stage 5 — Historical intelligence and risk
Implement:
	•	Historical baselines.
	•	Robust anomaly detection.
	•	Time-series analysis.
	•	Spatial change detection.
	•	Risk assessment records.
	•	Event lifecycle.
	•	Evidence lineage.
	•	Human review.
Acceptance:
	•	Every event can be traced to its evidence.
	•	Anomalies and risks are separate.
	•	Uncertainty is exposed.
	•	Human review is supported.
Stage 6 — CAIMEX and AI intelligence
Implement:
	•	CAIMEX server-side API client.
	•	Model discovery.
	•	AI orchestration.
	•	Ask SIMORA.
	•	Context resolution.
	•	Hybrid retrieval.
	•	Document intelligence.
	•	Evidence-grounded responses.
	•	Model execution logs.
	•	Test evidence records.
Acceptance:
	•	Actual AI requests pass through CAIMEX.
	•	API keys remain server-side.
	•	The served model is recorded where available.
	•	AI can explain a real stored intelligence event.
	•	AI cannot access unauthorised mine data.
	•	AI cannot invent scientific values.
Stage 7 — Reporting and operational readiness
Implement:
	•	Notifications.
	•	Reporting.
	•	Subscription entitlements.
	•	Data freshness.
	•	Processing monitoring.
	•	Administrative diagnostics.
	•	Deployment configuration.
Acceptance:
	•	Events can trigger authorised notifications.
	•	Reports retain evidence references.
	•	Processing failures are visible.
	•	System health can be monitored.
 
⸻
 
PART XXIII — HACKATHON DEMONSTRATION
23. Reproducible demonstration environment
Prepare a controlled demonstration mine.
Include:
	•	A sample mine boundary.
	•	Several zones.
	•	Sample assets.
	•	Actual or appropriately licensed source observations.
	•	Derived measurements.
	•	Historical comparisons.
	•	At least one documented intelligence event.
	•	Supporting evidence.
	•	A sample inspection record.
Label demonstration data clearly.
If synthetic measurements are used, identify them as synthetic.
Do not present synthetic data as actual monitoring of a real operating mine.
23.1 Demonstration task
The judge should be able to:
	1.	Open the demonstration mine.
	2.	View its current monitoring summary.
	3.	Select a monitoring zone.
	4.	Inspect its latest available observations.
	5.	Open a historical comparison.
	6.	View a detected change.
	7.	Inspect the supporting evidence.
	8.	Ask SIMORA why the event was flagged.
	9.	Receive a CAIMEX-generated explanation.
	10.	Inspect the evidence and limitations.
	11.	View the recorded model execution.
23.2 What the judges should be able to verify
	•	SIMORA is a functioning mining intelligence application.
	•	Real geospatial datasets or clearly labelled demonstration data are used.
	•	Scientific measurements are computed independently of the LLM.
	•	CAIMEX is actually used through its API.
	•	The AI receives contextual mine evidence.
	•	The output is checked against source records.
	•	The application communicates limitations.
	•	The workflow is repeatable.
23.3 CAIMEX application preparation
The project must maintain genuine evidence for the application questions.
What did you test, and what did you learn?
Document one real failure or risk investigation, the result and a limitation users should know about.
How did your team use CAIMEX?
Record an actual prompt, actual model output and what the team checked or changed afterward.
How can judges try your project?
Provide a working URL if available, test account instructions where appropriate and one repeatable task.
For a live demo, show the complete journey from mine evidence to a CAIMEX-grounded explanation.
Never fabricate successful tests, API usage or model responses.
 
⸻
 
PART XXIV — FINAL ENGINEERING ACCEPTANCE CRITERIA
SIMORA’s technical architecture is considered implemented only when the following conditions are met.
Data infrastructure
	•	☐ Organisation and mine hierarchy implemented.
	•	☐ Mine boundaries and zones stored in PostGIS.
	•	☐ Assets are linked to their correct zones.
	•	☐ Source registry implemented.
	•	☐ Observation model implemented.
	•	☐ Data provenance retained.
Satellite processing
	•	☐ Copernicus discovery integration works.
	•	☐ Sentinel-1 observations can be discovered.
	•	☐ Sentinel-2 observations can be discovered.
	•	☐ Spatial and temporal filtering works.
	•	☐ Processing jobs are asynchronous.
	•	☐ Source quality is evaluated.
	•	☐ Derived measurements are reproducible.
Scientific intelligence
	•	☐ Optical indices are validated.
	•	☐ Radar-derived outputs are appropriately labelled.
	•	☐ Terrain analysis works.
	•	☐ Historical baselines are implemented.
	•	☐ Anomaly detection is implemented.
	•	☐ Spatial aggregation works.
	•	☐ Risk assessments retain their methodology.
	•	☐ Missing data is handled correctly.
Evidence and events
	•	☐ Evidence lineage is implemented.
	•	☐ Intelligence events have a lifecycle.
	•	☐ Human verification is supported.
	•	☐ Historical event changes are retained.
	•	☐ Quality and uncertainty are visible.
AI and CAIMEX
	•	☐ Actual CAIMEX API integration works.
	•	☐ CAIMEX secrets are server-side.
	•	☐ Model discovery is implemented.
	•	☐ Ask SIMORA uses mine-specific context.
	•	☐ Retrieval respects access permissions.
	•	☐ AI explanations reference actual evidence.
	•	☐ Model execution records are retained.
	•	☐ Genuine CAIMEX test evidence is available.
Security and operations
	•	☐ Cross-tenant RLS tests pass.
	•	☐ Storage access is protected.
	•	☐ Background jobs are scoped.
	•	☐ Audit records are retained.
	•	☐ Subscription entitlements are enforced.
	•	☐ Processing failures are observable.
	•	☐ Demonstration workflow is repeatable.
 
⸻
 
FINAL INSTRUCTION TO CLAUDE CODE
Treat this document as the consolidated technical authority for SIMORA.
Do not create another series of overlapping architecture documents.
First inspect the existing repository and identify what is already implemented.
Then produce an implementation assessment, identify missing infrastructure and create a practical implementation sequence.
Preserve working code and database structures wherever possible.
Do not introduce unnecessary technologies or services.
Do not implement placeholder algorithms and present them as production-grade scientific intelligence.
Do not invent satellite observations, measurements, risk scores or validation results.
Use CAIMEX as the actual AI gateway for the project.
Build the scientific engine independently from the language model.
Maintain traceability between original data, processing, measurements, intelligence events and AI explanations.
Prioritise correctness, reliability, data provenance, security and a working end-to-end demonstration over feature count.
The ultimate engineering objective is to make SIMORA a credible mining intelligence system: one that can observe, analyse, contextualise, explain and track changes across authorised mine environments while making the evidence and limitations behind its conclusions visible.
