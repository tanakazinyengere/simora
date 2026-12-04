Simora Intelligence.md

SIMORA — Document 07
Data Intelligence & Mine Knowledge Architecture
Product: SIMORA — Satellite Intelligence for Mining Operations, Risks, and Analytics Organisation: Simora Labs Document type: Technical architecture and implementation specification Priority: Core platform infrastructure Audience: Claude Code, backend engineers, geospatial engineers, data engineers and AI engineers
 
⸻
 
1. Purpose
Build SIMORA’s unified data intelligence infrastructure.
SIMORA must not behave like an application that simply displays satellite images, generates AI summaries and presents generic mining statistics.
It must build and maintain a structured, continuously evolving understanding of each registered mine.
The platform must understand:
	•	Where a mine is located.
	•	What physical assets and operational zones exist within it.
	•	Which environmental and geological features surround it.
	•	What has been observed historically.
	•	What has changed.
	•	Which changes are significant.
	•	Which measurements support a conclusion.
	•	How reliable those measurements are.
	•	Which risks require further investigation.
	•	What information is missing.
	•	How new observations compare with historical conditions.
Every intelligence output must connect to a traceable body of evidence.
The fundamental architectural principle is:
SIMORA must transform disconnected geospatial, environmental, operational and documentary datasets into one coherent, time-aware mine knowledge system.
This document establishes that system.
2. Architectural decisions
Claude Code must follow these decisions. Do not replace them with a generic data dashboard architecture.
￼
These are architectural choices, not a requirement to install every dependency immediately.
Do not introduce a second database simply because a library supports it. Keep the operational system coherent.
2.1 Why this architecture?
Satellite imagery is large. Mine records are relational. Spatial calculations require geospatial operations. Historical intelligence requires time-series structures. Documents need searchable text and evidence references.
One ordinary relational schema cannot efficiently perform every task.
However, introducing multiple disconnected databases would create unnecessary complexity.
The solution is a unified architecture with specialised storage and processing responsibilities:
	0.	PostgreSQL stores the authoritative mine knowledge records.
	0.	PostGIS handles spatial relationships.
	0.	Object storage holds large raster and document files.
	0.	STAC metadata makes geospatial observations discoverable.
	0.	Processing workers derive scientific measurements.
	0.	The intelligence layer converts validated measurements into operational information.
	0.	The AI layer retrieves and explains that information.
Official technical references:
	•	OGC STAC: https://www.ogc.org/standards/stac/
	•	OGC Cloud Optimized GeoTIFF: https://www.ogc.org/standards/ogc-cloud-optimized-geotiff/
	•	PostGIS: https://postgis.net/documentation/
	•	openEO: https://openeo.org/documentation/
3. SIMORA’s mine knowledge hierarchy
SIMORA needs a comprehensive mining data taxonomy.
The application must not treat a mine as one geographical polygon containing a few generic indicators.
A mine is a collection of interconnected physical assets, operational areas, environmental relationships, geological features and historical observations.
Build the following hierarchy.
3.1 Level 1 — Organisation
The organisation is the commercial and administrative owner of the SIMORA account.
It contains:
	•	Registered organisation.
	•	Subscription and billing information.
	•	Verified mine licences.
	•	Organisation administrators.
	•	Employees and authorised users.
	•	Mine ownership or operational relationships.
	•	Organisation-wide reporting permissions.
	•	Audit and compliance records.
An organisation can manage multiple mines.
A user may have access to more than one mine, depending on their permissions.
3.2 Level 2 — Mine
Each mine must be represented as a distinct intelligence environment.
Core attributes:
	•	Mine name.
	•	Mine identifier.
	•	Country and administrative region.
	•	Geographic coordinates.
	•	Mine boundary.
	•	Mine type.
	•	Primary mineral or commodity.
	•	Operating status.
	•	Ownership or operator.
	•	Licence reference.
	•	Licence verification status.
	•	Registration date.
	•	Last data update.
	•	Monitoring configuration.
Mine types must be classified properly:
By extraction method
	•	Open-pit mining.
	•	Underground mining.
	•	Alluvial mining.
	•	Placer mining.
	•	Quarrying.
	•	Other recognised extraction methods.
By commodity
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
The system must support multiple commodities and multiple extraction methods within one mine.
Do not assume that the commodity determines the mine’s operational risk profile.
3.3 Level 3 — Mine zones
A mine must be divided into independently monitored geographical zones.
Initial zone classifications:
	0.	Extraction zones.
	0.	Underground infrastructure zones.
	0.	Waste and tailings zones.
	0.	Processing and plant zones.
	0.	Water management zones.
	0.	Environmental buffer zones.
	0.	Transportation and access zones.
	0.	Storage and material handling zones.
	0.	Administrative and support zones.
	0.	Geological and geotechnical monitoring zones.
Each zone must have:
	•	Unique identifier.
	•	Parent mine.
	•	Name.
	•	Classification.
	•	Polygon or multipolygon geometry.
	•	Area.
	•	Operational status.
	•	Monitoring priority.
	•	Assigned responsible department.
	•	Associated assets.
	•	Relevant risk categories.
A mine can have several zones of the same classification.
Zones must be independently analysed but remain connected to the mine-wide intelligence system.
3.4 Level 4 — Physical assets and features
Within each zone, SIMORA must maintain identifiable assets.
Examples:
Geotechnical and extraction assets
	•	Open-pit excavation.
	•	Pit wall.
	•	Highwall.
	•	Underground shaft.
	•	Mine portal.
	•	Waste rock dump.
	•	Tailings storage facility.
	•	Embankment.
	•	Stockpile.
	•	Slope.
	•	Excavation boundary.
Water assets
	•	Tailings pond.
	•	Retention pond.
	•	River.
	•	Stream.
	•	Drainage channel.
	•	Water storage facility.
	•	Surface-water collection area.
Infrastructure
	•	Processing plant.
	•	Access road.
	•	Railway.
	•	Conveyor.
	•	Buildings.
	•	Power infrastructure.
	•	Waste management facility.
Each asset must be represented as a spatially identifiable object.
Not every asset will be automatically detectable from satellite imagery.
Some must be manually registered, imported from mine GIS files, or verified by authorised personnel.
SIMORA must distinguish between:
	•	Automatically detected assets.
	•	Imported assets.
	•	Manually registered assets.
	•	AI-suggested assets.
	•	Human-verified assets.
An AI-suggested feature must never silently become a verified mine asset.
4. Intelligence data classification
Build a formal classification system for all intelligence collected and generated by SIMORA.
The following categories are the foundation of the platform.
4.1 Ground stability and geotechnical intelligence
Highest operational significance
This category focuses on changes in terrain, surface deformation and geological conditions that may warrant further geotechnical investigation.
Subcategories:
	•	Surface displacement.
	•	Ground deformation.
	•	Subsidence indicators.
	•	Slope movement indicators.
	•	Pit wall changes.
	•	Excavation geometry changes.
	•	Terrain elevation changes.
	•	Surface disturbance.
	•	Settlement patterns.
	•	Tailings facility deformation indicators.
	•	Structural surface changes.
Relevant methods and sources:
	•	Sentinel-1 Synthetic Aperture Radar.
	•	Interferometric SAR (InSAR).
	•	Digital Elevation Models.
	•	Optical change detection.
	•	Historical terrain comparison.
	•	Ground-based survey measurements.
	•	Instrumentation records, when supplied.
Important limitations:
Optical satellite imagery does not directly measure underground stability.
SAR deformation measurements require appropriate acquisition geometry, coherence, atmospheric correction, processing quality and interpretation.
A detected surface movement signal is not automatically proof of an impending collapse.
SIMORA must communicate these limitations clearly.
4.2 Environmental intelligence
Subcategories:
	•	Vegetation health.
	•	Vegetation loss.
	•	Surface disturbance.
	•	Land-cover changes.
	•	Water-body changes.
	•	Surface-water extent.
	•	Sediment-related indicators.
	•	Soil exposure.
	•	Reclamation progress.
	•	Environmental buffer changes.
	•	Deforestation indicators.
	•	Drainage changes.
	•	Potential environmental encroachment.
Relevant data:
	•	Sentinel-2.
	•	Sentinel-1.
	•	Land-cover datasets.
	•	Digital elevation models.
	•	Historical imagery.
	•	Mine environmental reports.
Example indices:
NDVI:
[ NDVI=\frac{NIR-Red}{NIR+Red} ]
NDWI:
[ NDWI=\frac{Green-NIR}{Green+NIR} ]
These indices must be computed using the correct bands, reflectance scaling, masks and processing conventions.
Do not compare measurements from incompatible sensors or processing versions without normalisation.
4.3 Hydrological and water intelligence
Subcategories:
	•	Surface-water extent.
	•	Water-body expansion.
	•	Water-body contraction.
	•	Drainage network changes.
	•	Catchment relationships.
	•	Water accumulation indicators.
	•	Rainfall accumulation.
	•	Rainfall intensity.
	•	Antecedent rainfall.
	•	Flood exposure.
	•	Water proximity to operational assets.
	•	Tailings and retention water observations.
Sources:
	•	Sentinel-1.
	•	Sentinel-2.
	•	Digital elevation models.
	•	NASA GPM IMERG.
	•	Available local weather observations.
	•	Mine water monitoring records.
Rainfall is particularly important because it can influence flooding, drainage conditions, slope behaviour and operational exposure.
However, rainfall data alone cannot establish that a slope is unstable.
NASA’s IMERG dataset offers precipitation estimates at approximately 0.1-degree spatial resolution and 30-minute temporal resolution. This is useful for regional rainfall context, but it is too coarse to represent conditions at every individual mine asset. Use local gauges and higher-resolution datasets where available.
Reference: https://gpm.nasa.gov/data/directory
4.4 Operational and extraction intelligence
Subcategories:
	•	Active excavation extent.
	•	Excavation expansion.
	•	Surface material disturbance.
	•	Stockpile footprint changes.
	•	Road and access changes.
	•	Infrastructure expansion.
	•	Land-use changes.
	•	Operational footprint changes.
	•	Mine development progress.
Satellite observations should be treated as indirect evidence.
For example, an increase in disturbed surface area may suggest expansion of extraction activity, but it does not establish actual production volume.
SIMORA must not convert surface-area estimates into tonnes extracted without a validated mine-specific model and appropriate supporting data.
4.5 Infrastructure intelligence
Subcategories:
	•	Building footprint changes.
	•	Road condition indicators.
	•	Access route changes.
	•	Infrastructure expansion.
	•	Potential encroachment.
	•	Structural surface changes.
	•	Facility proximity to hazards.
Satellite-derived infrastructure observations should be labelled according to their actual resolution and confidence.
4.6 Atmospheric and climate intelligence
Subcategories:
	•	Rainfall.
	•	Temperature.
	•	Heat exposure.
	•	Drought indicators.
	•	Seasonal variation.
	•	Severe weather context.
	•	Historical climate anomalies.
These datasets should support operational context, not replace mine-level weather instrumentation.
4.7 Compliance and documentary intelligence
Subcategories:
	•	Mining licence records.
	•	Environmental permits.
	•	Inspection reports.
	•	Safety documentation.
	•	Environmental impact assessments.
	•	Geotechnical reports.
	•	Incident reports.
	•	Corrective action records.
	•	Operational procedures.
	•	Water management plans.
	•	Rehabilitation plans.
Documents must be linked to the mine, zone, asset, event or relevant reporting period.
SIMORA must distinguish documentary claims from independently observed satellite evidence.
4.8 Human inspection and instrumentation intelligence
This category is essential.
Satellite intelligence cannot replace every form of mine monitoring.
Allow authorised users to register:
	•	Ground inspection results.
	•	Geotechnical observations.
	•	Survey measurements.
	•	Piezometer readings.
	•	Rain gauge readings.
	•	Water-level measurements.
	•	Crack observations.
	•	Equipment monitoring results.
	•	Safety incidents.
	•	Corrective actions.
	•	Photographic evidence.
Each record must identify the submitting user, measurement time, location, instrument where relevant, units and verification status.
Human and instrument observations can provide important ground truth for validating satellite-derived indicators.
5. Data source architecture
Create a source registry.
Every external dataset must be registered with:
	•	Source name.
	•	Provider.
	•	Dataset identifier.
	•	Sensor or instrument.
	•	Spatial resolution.
	•	Temporal resolution.
	•	Coverage.
	•	Units.
	•	Available variables.
	•	Data licence.
	•	Access method.
	•	Update frequency.
	•	Known limitations.
	•	Processing requirements.
	•	Last successful ingestion.
Initial source strategy:
￼
Do not make the application depend on one satellite provider or one processing platform.
Create source adapters.
5.1 Satellite access
Investigate and implement access through the Copernicus Data Space Ecosystem.
Reference:
https://dataspace.copernicus.eu/
Use available catalogue and processing APIs to discover and retrieve relevant Sentinel observations.
Do not build a system that downloads every satellite scene for every mine.
The preferred workflow is:
	0.	Register a mine boundary.
	0.	Query available satellite observations intersecting that boundary.
	0.	Filter observations by sensor, date, coverage and quality.
	0.	Retrieve only the relevant spatial and temporal subset.
	0.	Process the required variables.
	0.	Store derived outputs and metadata.
	0.	Retain source references for reproducibility.
Where compatible cloud-hosted data are available, use remote access and cloud processing rather than unnecessary full-scene downloads.
5.2 STAC metadata
Implement STAC-compatible metadata for discoverability.
STAC provides a standard way to describe geospatial assets using their location, time and associated data files.
Use:
	•	STAC Item for an individual observation or geospatial product.
	•	STAC Collection for related datasets.
	•	STAC Catalog for grouping and discovery.
	•	STAC API-compatible queries where appropriate.
Store the STAC item identifier, collection, acquisition time, geometry, asset references and relevant extensions.
Do not store large satellite files as database blobs.
Official specification:
https://docs.ogc.org/cs/25-004/25-004.html
5.3 Cloud Optimized GeoTIFF
Use COG for suitable raster products.
COG allows clients to request specific portions of raster files using HTTP range requests rather than downloading the entire image.
This is important for:
	•	Mine-specific imagery.
	•	Raster map layers.
	•	Vegetation indices.
	•	Water masks.
	•	Deformation products.
	•	Terrain products.
	•	Historical comparisons.
Store raster metadata separately from the raster itself.
Official standard:
https://docs.ogc.org/is/21-026/21-026.html
6. The unified observation model
This is one of the most important parts of SIMORA.
Every observation, whether external or internally generated, must follow a consistent data structure.
An observation is a time-specific piece of evidence associated with a location, asset, zone or mine.
Examples:
	•	Sentinel-2 vegetation observation.
	•	Sentinel-1 radar observation.
	•	Rainfall estimate.
	•	Ground displacement measurement.
	•	Water-level measurement.
	•	Human inspection result.
	•	Detected excavation change.
Each observation should contain:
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
  "geometry": null,
  "value": null,
  "unit": "mm",
  "quality_status": "pending_validation",
  "confidence": null,
  "processing_version": null,
  "evidence_reference": null,
  "metadata": {}
}
This is a conceptual schema. Adapt geometry, numeric types and metadata storage to PostgreSQL/PostGIS.
Important rules:
	•	observed_at is when the measurement applies.
	•	ingested_at is when SIMORA received it.
	•	source_id identifies the original source.
	•	processing_version identifies the algorithm version.
	•	quality_status records validation state.
	•	evidence_reference links to the original or derived evidence.
	•	value must never contain an undocumented unit.
	•	Null values must remain null rather than being replaced with zero.
An observation without a valid source and timestamp must not become authoritative intelligence.
7. Data provenance and evidence lineage
Every derived intelligence result must be traceable backwards.
For example:
A SIMORA warning says:
“Unusual surface movement detected in Zone B.”
The system must be able to identify:
	0.	The warning record.
	0.	The risk rule or model that generated it.
	0.	The derived deformation measurement.
	0.	The processing job.
	0.	The source satellite observations.
	0.	Their acquisition dates.
	0.	Their quality information.
	0.	The mine zone geometry used.
	0.	The algorithm version.
	0.	Any subsequent human review.
This is data lineage.
Implement a directed evidence graph.
Conceptually:
Satellite observation
        |
        v
Preprocessing job
        |
        v
Derived measurement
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
Human review / action
The graph must support multiple source observations and multiple derived measurements.
For example, a rainfall-related slope exposure assessment could depend on:
	•	Recent rainfall.
	•	Historical rainfall baseline.
	•	Terrain slope.
	•	Drainage proximity.
	•	Mine zone classification.
	•	Existing ground inspection records.
Do not create one generic evidence field containing an unstructured paragraph.
Use explicit relationships between records.
7.1 Evidence quality
Implement a quality framework that distinguishes:
	•	Source quality.
	•	Spatial accuracy.
	•	Temporal relevance.
	•	Measurement validity.
	•	Processing quality.
	•	Coverage completeness.
	•	Confidence in interpretation.
Do not collapse all of these into one arbitrary confidence percentage.
A satellite observation can be technically valid but spatially too coarse for a particular asset.
A measurement can be recent but affected by poor radar coherence.
A derived metric can be calculated correctly but lack enough historical observations for a reliable baseline.
Expose these limitations separately.
8. Historical mine intelligence
SIMORA must understand how each mine changes over time.
A single observation is rarely enough to establish whether a condition is unusual.
Build historical baselines for each relevant mine, zone and asset.
8.1 Time-series architecture
Every derived metric should be associated with:
	•	Mine.
	•	Zone.
	•	Asset, where relevant.
	•	Metric definition.
	•	Measurement date.
	•	Value.
	•	Unit.
	•	Source observation IDs.
	•	Processing version.
	•	Quality indicators.
	•	Baseline reference.
Support multiple temporal resolutions:
	•	Observation-level.
	•	Daily.
	•	Weekly.
	•	Monthly.
	•	Seasonal.
	•	Annual.
Do not aggregate every dataset into daily values automatically.
For example, Sentinel-2 observations are not necessarily available every day, and cloud cover may prevent usable observations.
Missing observations must remain missing.
8.2 Historical baselines
Build mine-specific and zone-specific baselines.
For each metric, calculate appropriate statistics:
	•	Mean.
	•	Median.
	•	Standard deviation.
	•	Median absolute deviation.
	•	Minimum and maximum.
	•	Percentiles.
	•	Seasonal distributions.
	•	Observation count.
	•	Data coverage.
Use robust statistics where outliers are common.
For a measurement series (x_1,\ldots,x_n):
[ MAD=median(|x_i-median(x)|) ]
A robust anomaly score can be constructed using:
[ Z_r=\frac{0.6745(x-median(x))}{MAD} ]
Handle zero or near-zero MAD safely.
Do not blindly apply normal-distribution assumptions to every geospatial measurement.
The appropriate baseline must account for:
	•	Seasonality.
	•	Sensor differences.
	•	Acquisition geometry.
	•	Spatial resolution.
	•	Missing observations.
	•	Processing changes.
	•	Mine operational changes.
Where a mine has insufficient historical data, use a clearly labelled provisional baseline or an appropriate regional reference.
Never pretend that a provisional baseline is equivalent to a well-established mine-specific historical baseline.
8.3 Change detection
Implement multiple change-detection approaches rather than relying on a single difference calculation.
Initial methods:
A. Direct temporal difference
[ \Delta X=X_t-X_{t-1} ]
Useful for simple comparisons, but sensitive to noise and acquisition differences.
B. Relative change
[ \Delta X_{%}= \frac{X_t-X_{baseline}}{|X_{baseline}|+\epsilon} \times100 ]
Only use where the denominator and variable semantics make relative change meaningful.
C. Robust anomaly detection
Compare the current observation against the mine’s historical distribution.
D. Spatial change detection
Compare corresponding geographical regions rather than only whole-mine averages.
E. Time-series change-point detection
Identify sustained changes in a metric’s statistical behaviour.
Potential techniques include CUSUM and Bayesian change-point detection.
These methods must be selected and calibrated for the relevant data rather than applied indiscriminately.
8.4 Spatial aggregation
A mine-wide average can hide a serious localised change.
Therefore, calculate metrics at multiple spatial levels:
	0.	Individual pixel or raster cell.
	0.	Asset.
	0.	Zone.
	0.	Mine.
	0.	Surrounding environmental context.
For each aggregation, retain:
	•	Mean.
	•	Median.
	•	Percentiles.
	•	Area affected.
	•	Valid pixel count.
	•	Total expected pixel count.
	•	Coverage percentage.
	•	Spatial distribution.
	•	Highest-severity localised region.
For example, a mine may have a stable overall vegetation index while a small area near a water management asset experiences substantial change.
The platform must not allow the mine-wide average to conceal this.
9. Spatial intelligence engine
The spatial intelligence engine connects observations to real mine geography.
Use PostGIS as the authoritative spatial database.
Required capabilities:
	•	Point-in-polygon.
	•	Polygon intersection.
	•	Buffer analysis.
	•	Distance calculations.
	•	Nearest asset.
	•	Area calculations.
	•	Geometry validation.
	•	Spatial joins.
	•	Raster-to-vector relationships.
	•	Zone containment.
	•	Boundary overlap detection.
Examples:
	•	Identify observations inside a tailings facility boundary.
	•	Identify surface-water expansion near an operational asset.
	•	Calculate disturbed land area inside a mine boundary.
	•	Identify changes within an environmental buffer.
	•	Associate rainfall and terrain context with a specific zone.
	•	Identify assets within a defined distance of a detected feature.
All geometries must use explicit coordinate reference systems.
Use appropriate projected coordinate systems for area and distance calculations.
Do not calculate mine-site areas or distances directly from longitude and latitude degrees.
9.1 Mine boundary integrity
A mine boundary must be validated before it is used for intelligence processing.
Validation must include:
	•	Valid polygon geometry.
	•	Non-empty geometry.
	•	Expected coordinate range.
	•	Reasonable area.
	•	No unintended self-intersections.
	•	Consistent coordinate reference system.
	•	Duplicate geometry checks.
	•	Licence documentation relationship.
	•	Human verification status.
Where a licence boundary is unavailable, a manually supplied operational boundary may be used for provisional monitoring.
Clearly distinguish operational monitoring boundaries from legally verified licence boundaries.
10. Mine knowledge graph
SIMORA should maintain explicit relationships between its entities.
This does not require a separate graph database in the first release.
Use relational tables and relationship records in PostgreSQL.
The logical graph should connect:
Organisation
  |
  +-- Mine
        |
        +-- Zone
        |     |
        |     +-- Asset
        |     +-- Observation
        |     +-- Risk
        |     +-- Inspection
        |
        +-- Environmental feature
        |
        +-- Satellite observation
        |
        +-- Historical baseline
        |
        +-- Intelligence event
        |
        +-- Document
        |
        +-- User action
Every relationship must be explicit.
Examples:
	•	A mine contains zones.
	•	A zone contains assets.
	•	An observation intersects a zone.
	•	A measurement derives from observations.
	•	A risk assessment uses measurements.
	•	An intelligence event references a risk assessment.
	•	An inspection verifies or disputes an event.
	•	A corrective action responds to an event.
	•	A document supports or contextualises an assessment.
This relationship structure is essential for contextual AI.
Ask SIMORA must be able to answer:
“Why did Zone B receive a high-priority warning?”
It should retrieve the actual related evidence rather than searching a general collection of mine documents and guessing.
11. Intelligence event system
Create an event system that converts meaningful observations into actionable records.
An intelligence event is not the same as an observation.
An observation is evidence.
An intelligence event represents a significant interpreted condition that deserves attention.
Examples:
	•	Unusual surface disturbance.
	•	Potential water expansion near an operational zone.
	•	Significant terrain change.
	•	Sustained vegetation loss.
	•	Rainfall exposure exceeding a configured threshold.
	•	Potential access route disruption.
	•	A ground inspection confirming a previous anomaly.
	•	A previously detected anomaly returning to normal conditions.
Each event must contain:
	•	Event ID.
	•	Mine ID.
	•	Zone ID.
	•	Related asset IDs.
	•	Event category.
	•	Severity classification.
	•	Detection timestamp.
	•	Relevant observation period.
	•	Supporting measurement IDs.
	•	Detection method.
	•	Quality assessment.
	•	Confidence and uncertainty.
	•	Explanation.
	•	Recommended verification action.
	•	Human review status.
	•	Resolution status.
11.1 Event lifecycle
Use an explicit state machine:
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
Allow reopening if new evidence indicates that the condition has returned or worsened.
An event may also be marked:
	•	False positive.
	•	Insufficient evidence.
	•	Superseded.
	•	Unresolved.
	•	Monitoring continues.
Do not delete dismissed events from the historical record.
Retain the reason for dismissal and the reviewer.
12. Risk intelligence is not raw anomaly detection
This distinction must be implemented throughout the platform.
A change is not automatically a risk.
A statistical anomaly is not automatically a hazard.
A hazard indicator is not automatically evidence of an imminent incident.
SIMORA must maintain separate concepts:
￼
A risk engine must combine relevant evidence and explicit rules.
A conceptual risk model:
[ R=f(H,E,V,Q) ]
Where:
	•	(H) = hazard evidence.
	•	(E) = exposure.
	•	(V) = vulnerability.
	•	(Q) = evidence quality and uncertainty.
Do not invent a universal formula and apply it to every risk category.
Ground stability, environmental impact, flooding and infrastructure exposure require different assessment logic.
Each risk model must define:
	•	Required input variables.
	•	Variable units.
	•	Normalisation method.
	•	Weighting rationale.
	•	Thresholds.
	•	Missing-data behaviour.
	•	Uncertainty treatment.
	•	Validation dataset.
	•	Model version.
	•	Known limitations.
If essential data are missing, the system must say that the assessment is incomplete.
It must not silently substitute zero or fabricate a normal condition.
13. Data processing and orchestration
Implement a background processing architecture.
The application frontend must never be responsible for downloading and processing large satellite datasets.
Use this workflow:
Mine registration
      |
      v
Boundary validation
      |
      v
Observation discovery
      |
      v
Source quality filtering
      |
      v
Relevant data retrieval
      |
      v
Preprocessing
      |
      v
Scientific calculations
      |
      v
Spatial aggregation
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
Intelligence event generation
      |
      v
Database publication
      |
      v
Dashboard / Alerts / Ask SIMORA
Each processing step must be independently identifiable and repeatable.
13.1 Job management
Create processing jobs with:
	•	Job ID.
	•	Mine ID.
	•	Job type.
	•	Input references.
	•	Processing parameters.
	•	Algorithm version.
	•	Priority.
	•	Status.
	•	Started timestamp.
	•	Completed timestamp.
	•	Retry count.
	•	Error details.
	•	Output references.
Statuses:
	•	QUEUED.
	•	RUNNING.
	•	SUCCEEDED.
	•	FAILED.
	•	CANCELLED.
	•	RETRYING.
Implement idempotency.
Reprocessing the same source data with the same algorithm version and parameters should not create duplicate authoritative records.
13.2 Incremental processing
Do not reprocess the entire history every time a new observation arrives.
Use incremental workflows:
	0.	Discover new observations.
	0.	Compare against previously ingested source identifiers.
	0.	Process only new or changed source assets.
	0.	Recalculate affected metrics.
	0.	Update historical aggregates where necessary.
	0.	Re-evaluate affected events.
	0.	Publish updated intelligence.
When a processing algorithm changes, create a new processing version.
Do not silently overwrite previous scientific results.
13.3 Processing efficiency
Implement:
	•	Spatial clipping.
	•	Temporal filtering.
	•	Raster window reads.
	•	Tiled processing.
	•	Parallel execution where appropriate.
	•	Intermediate result caching.
	•	Reusable derived products.
	•	Lazy array computation where beneficial.
	•	Retry and checkpoint support.
Use GDAL and Rasterio for geospatial raster processing.
Use Xarray for multidimensional datasets and time-series raster cubes where appropriate.
Consider Dask when computations genuinely require parallel or distributed execution.
Do not introduce distributed infrastructure prematurely for a hackathon demonstration.
13.4 openEO
Keep the processing architecture compatible with openEO concepts.
openEO allows Earth observation workflows to be represented as process graphs and executed on compatible backends.
This is useful for separating the definition of a processing workflow from the underlying processing infrastructure.
It can become a future processing integration point.
Do not assume that every openEO provider has the same collections, processes, pricing or processing limits.
References:
	•	https://api.openeo.org/
	•	https://openeo.org/documentation/
14. Database implementation
Build the following logical tables in PostgreSQL.
Names may be adjusted to existing project conventions, but relationships and responsibilities must be preserved.
14.1 Organisation and access
	•	organisations
	•	organisation_members
	•	mines
	•	mine_members
	•	mine_licences
	•	mine_verification_records
14.2 Spatial structure
	•	mine_boundaries
	•	mine_zones
	•	mine_assets
	•	environmental_features
	•	monitoring_areas
Use PostGIS geometry columns and spatial indexes.
14.3 Data sources and ingestion
	•	data_sources
	•	source_collections
	•	source_observations
	•	ingestion_jobs
	•	ingestion_logs
	•	source_quality_reports
14.4 Scientific processing
	•	processing_jobs
	•	processing_versions
	•	processing_inputs
	•	processing_outputs
	•	derived_measurements
	•	raster_products
	•	vector_products
14.5 Historical intelligence
	•	metric_definitions
	•	metric_observations
	•	historical_baselines
	•	spatial_aggregates
	•	change_detections
	•	anomaly_records
14.6 Risk and events
	•	risk_models
	•	risk_assessments
	•	intelligence_events
	•	event_evidence
	•	event_reviews
	•	event_status_history
	•	corrective_actions
14.7 Human and documentary intelligence
	•	inspections
	•	inspection_measurements
	•	instrument_records
	•	documents
	•	document_versions
	•	document_extractions
	•	document_entity_links
14.8 Provenance and audit
	•	evidence_lineage
	•	data_quality_assessments
	•	model_execution_records
	•	audit_logs
Use UUID primary keys, appropriate foreign keys, indexes and constraints.
Use timestamps consistently in UTC.
Store the original observation time separately from ingestion and processing times.
Use numeric types appropriate to the precision of each measurement.
Do not store every raster pixel as a PostgreSQL row.
Large raster data belong in object storage, with metadata and references in PostgreSQL.
15. Multi-tenant data security
SIMORA contains commercially sensitive mining information.
Mine boundaries, operational observations, safety reports, inspection records and licence documents must be protected.
Implement tenant isolation using Supabase Auth and PostgreSQL Row Level Security.
Rules:
	0.	Every mine belongs to an organisation or has an explicitly recorded operating relationship.
	0.	Users must have an active membership or explicitly authorised relationship.
	0.	A user cannot access another organisation’s mine by changing a URL or API parameter.
	0.	Document storage must enforce organisation and mine access.
	0.	Background jobs must execute with explicit organisation and mine scope.
	0.	Service-role credentials must never be exposed to the frontend.
	0.	AI retrieval must apply the same access restrictions as ordinary database queries.
	0.	Generated reports must not contain information from unauthorised mines.
	0.	Administrative access must be logged.
	0.	Licence verification does not automatically grant every employee access to every mine.
Create automated tests for cross-tenant access.
This is a release-blocking requirement.
16. Ask SIMORA integration
Ask SIMORA must operate on top of the mine knowledge system.
It must not become a separate chatbot with disconnected data.
When a user opens Ask SIMORA from a mine or zone, provide the AI orchestration layer with structured context.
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
The context must be generated from authenticated application state and validated against the user’s permissions.
The AI should retrieve:
	•	Relevant observations.
	•	Derived measurements.
	•	Historical baselines.
	•	Related events.
	•	Supporting evidence.
	•	Relevant documents.
	•	Previous inspections.
	•	Current data limitations.
Example question:
“Why has this zone been flagged?”
Expected processing:
	0.	Resolve the selected zone.
	0.	Retrieve the event.
	0.	Retrieve its evidence.
	0.	Retrieve relevant historical measurements.
	0.	Retrieve quality assessments.
	0.	Retrieve relevant inspection records.
	0.	Construct a grounded context.
	0.	Send the context to CAIMEX.
	0.	Produce an explanation.
	0.	Return evidence references and limitations.
The AI must never independently invent a measurement or risk classification.
It must distinguish:
	•	What was measured.
	•	What was calculated.
	•	What was inferred.
	•	What remains unknown.
	•	What should be inspected.
16.1 Retrieval architecture
Implement hybrid retrieval.
Use:
	•	Structured PostgreSQL queries for authoritative records.
	•	PostGIS for spatial retrieval.
	•	PostgreSQL full-text search for documents.
	•	pgvector for semantic retrieval.
	•	Metadata filters for mine, zone, asset and date.
	•	Reciprocal Rank Fusion (RRF) or another evaluated fusion method to combine retrieval rankings.
Do not rely on vector similarity alone.
A document mentioning a different mine must never be returned as evidence for the current mine simply because its text is semantically similar.
Apply permission filters before content reaches the model.
16.2 CAIMEX usage evidence
Since CAIMEX is part of the hackathon implementation, retain an auditable record of its actual use.
Create model execution records containing:
	•	Request ID.
	•	Mine context identifier, not unnecessary sensitive content.
	•	Prompt template version.
	•	Task category.
	•	Requested model.
	•	Actual served model, where returned.
	•	Routing metadata.
	•	Timestamp.
	•	Response status.
	•	Latency.
	•	Token usage, when available.
	•	Validation result.
	•	Human review outcome.
Keep sensitive documents and API secrets out of ordinary logs.
Maintain a separate hackathon testing record with:
	•	Test objective.
	•	Prompt used.
	•	Model response.
	•	What the team checked.
	•	What was changed afterward.
	•	Failure or limitation discovered.
	•	Date of test.
This must contain actual test evidence, not invented examples presented as completed experiments.
This record will support the CAIMEX application questions:
	0.	What did the team test and learn?
	0.	What risk or failure did the team investigate?
	0.	How did the team use CAIMEX?
	0.	What example prompt was used?
	0.	What did CAIMEX produce?
	0.	What did the team verify or change?
	0.	How can judges reproduce the demonstration?
17. Document intelligence and evidence connections
Mine documents should become structured knowledge sources.
The ingestion pipeline should:
	0.	Receive an authorised document.
	0.	Validate file type and size.
	0.	Store the original file.
	0.	Extract text.
	0.	Preserve page references.
	0.	Extract tables where possible.
	0.	Identify dates, locations, assets and measurements.
	0.	Generate searchable chunks.
	0.	Store extraction confidence and provenance.
	0.	Link verified entities to the mine knowledge graph.
Recommended open-source tools to evaluate:
	•	Docling.
	•	Apache Tika.
	•	Unstructured.
	•	OCRmyPDF.
	•	Tesseract.
Do not assume that extracted text is correct simply because extraction succeeded.
Scanned reports, handwritten records, poor-quality tables and complex technical diagrams may require human review.
A document-derived claim must retain its document and page reference.
18. Data quality and uncertainty framework
Every data source and derived metric must be evaluated for quality.
Create a consistent quality classification:
￼
Quality must be metric-specific.
For example:
	•	Cloud contamination may make an optical observation unusable.
	•	Poor SAR coherence may make a deformation estimate unreliable.
	•	Coarse rainfall resolution may make a dataset useful regionally but inadequate for asset-level conclusions.
	•	An inspection without a confirmed location may be unsuitable for spatial comparison.
Do not convert all quality dimensions into an unexplained single percentage.
Display the relevant reason.
19. Data freshness and coverage
A mine dashboard must communicate when its information was last updated.
For every category, track:
	•	Latest observation date.
	•	Latest ingestion date.
	•	Latest successful processing date.
	•	Expected update frequency.
	•	Coverage percentage.
	•	Number of valid observations.
	•	Number of missing observations.
	•	Processing status.
Do not label a mine as safe or normal simply because no new warning has arrived.
The system must distinguish:
	•	No detected anomaly.
	•	No recent observation.
	•	Observation unavailable.
	•	Processing failed.
	•	Insufficient coverage.
	•	Monitoring suspended.
This distinction is essential to responsible mining intelligence.
20. User-facing intelligence hierarchy
The data architecture must support a simple, highly prioritised interface.
Do not expose the entire database to the user.
The dashboard should prioritise the most operationally important information.
Recommended hierarchy:
Level 1 — Mine condition
The current overall intelligence summary.
Examples:
	•	Monitoring normal.
	•	Attention required.
	•	Significant changes detected.
	•	Critical event under review.
	•	Insufficient recent data.
These labels describe monitoring status, not guarantees of safety.
Level 2 — Priority intelligence categories
	•	Ground stability.
	•	Water and hydrology.
	•	Environmental conditions.
	•	Operational changes.
	•	Infrastructure.
	•	Weather exposure.
Level 3 — Zone-level conditions
Show which zones contribute to the mine’s current intelligence picture.
Level 4 — Specialist measurements
Show detailed measurements, trends, comparisons, maps, source information and uncertainty.
Level 5 — Evidence and technical details
Expose processing history, source observations, quality reports and methodology.
This architecture should enable an Apple Weather-like progressive disclosure model: important information first, technical depth available when requested.
A user should not need to understand satellite processing to understand why an event requires attention.
21. APIs and service boundaries
Build independent backend service modules.
Suggested structure:
src/
  modules/
    organisations/
    mines/
    mine-zones/
    mine-assets/
    mine-boundaries/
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
    audit/
Suggested API responsibilities:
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
These are logical endpoints. Adapt to the existing application framework.
Every endpoint must enforce authentication, tenant scope and role permissions.
22. Commercial and subscription implications
SIMORA’s data infrastructure must support the commercial product.
Different subscription levels should be able to control:
	•	Number of registered mines.
	•	Monitoring area.
	•	Data refresh frequency.
	•	Historical retention.
	•	Advanced analysis.
	•	Specialist intelligence modules.
	•	Document processing capacity.
	•	Report generation.
	•	Number of authorised users.
	•	Integration capabilities.
Do not implement artificial restrictions that undermine the scientific integrity of the system.
For example, a lower-tier customer must not receive a deliberately inaccurate risk assessment.
Instead, subscription limits should govern service capacity, monitoring coverage, processing frequency and advanced capabilities.
Maintain clear distinctions between:
	•	Available data.
	•	Data actually processed.
	•	Features included in the subscription.
	•	Data unavailable from the provider.
	•	Optional advanced monitoring services.
23. Initial implementation strategy
Build the foundation in stages.
Do not attempt to implement every specialist satellite algorithm before the mine knowledge infrastructure works.
Phase 1 — Mine knowledge foundation
Implement:
	•	Organisation and mine entities.
	•	Mine registration.
	•	Mine boundaries.
	•	Mine zones.
	•	Mine assets.
	•	PostGIS.
	•	Role-based access.
	•	Licence verification records.
	•	Data source registry.
	•	Observation schema.
	•	Evidence lineage schema.
Acceptance criteria:
	•	An organisation can register a mine.
	•	A mine can contain multiple zones.
	•	Zones can contain multiple assets.
	•	Spatial geometry is stored correctly.
	•	Tenant isolation is verified.
	•	Every mine can be associated with monitoring metadata.
Phase 2 — Satellite observation ingestion
Implement:
	•	Copernicus Data Space discovery integration.
	•	Sentinel-1 and Sentinel-2 observation discovery.
	•	STAC metadata storage.
	•	Spatial and temporal filtering.
	•	Observation quality records.
	•	Ingestion job management.
	•	Object storage references.
Acceptance criteria:
	•	SIMORA can discover observations intersecting a registered mine boundary.
	•	It can record their source and acquisition metadata.
	•	It can reject irrelevant or unsuitable observations.
	•	It does not download unnecessary full-scene data.
	•	Failed jobs can be retried safely.
Phase 3 — Scientific measurement pipeline
Implement initial validated calculations:
	•	Optical vegetation indices.
	•	Water-related optical indices.
	•	Surface change indicators.
	•	Basic radar-derived change observations.
	•	Terrain slope and drainage analysis.
	•	Spatial aggregation.
	•	Historical baselines.
Do not claim advanced InSAR deformation monitoring until the complete processing pipeline has been implemented and validated.
Acceptance criteria:
	•	Every measurement has a source.
	•	Every measurement has a unit.
	•	Every calculation has a version.
	•	Invalid input produces an explicit failure.
	•	Missing observations are not converted to zero.
	•	Results can be reproduced.
Phase 4 — Historical and risk intelligence
Implement:
	•	Historical comparisons.
	•	Robust anomaly detection.
	•	Spatial change analysis.
	•	Risk assessment records.
	•	Event lifecycle.
	•	Evidence lineage.
	•	Quality and uncertainty reporting.
Acceptance criteria:
	•	A detected anomaly can be traced to its source.
	•	The system can distinguish anomaly from risk.
	•	Insufficient evidence is clearly identified.
	•	Human review is supported.
	•	Events retain their historical status changes.
Phase 5 — Ask SIMORA integration
Implement:
	•	Context resolution.
	•	Mine-scoped retrieval.
	•	Spatially aware queries.
	•	Document retrieval.
	•	Evidence-grounded explanations.
	•	CAIMEX integration.
	•	Model execution logging.
	•	Prompt evaluation.
Acceptance criteria:
	•	Ask SIMORA can explain an existing intelligence event.
	•	It can reference the measurements supporting its answer.
	•	It can identify missing evidence.
	•	It cannot retrieve another organisation’s information.
	•	It cannot invent authoritative scientific measurements.
24. Testing and validation
Create a proper validation suite.
The platform must be tested for scientific correctness, operational reliability and data security.
24.1 Geometry tests
Test:
	•	Invalid polygons.
	•	Self-intersecting boundaries.
	•	Empty geometries.
	•	Coordinate reference mismatches.
	•	Overlapping zones.
	•	Assets outside their parent mine.
	•	Area and distance calculations.
24.2 Data ingestion tests
Test:
	•	Duplicate satellite observations.
	•	Missing metadata.
	•	Incorrect timestamps.
	•	Unsupported formats.
	•	Corrupt raster files.
	•	Empty coverage.
	•	Failed downloads.
	•	Provider interruptions.
24.3 Scientific tests
Test:
	•	Known NDVI calculations.
	•	Known NDWI calculations.
	•	No-data propagation.
	•	Cloud masking.
	•	Raster alignment.
	•	Temporal comparison.
	•	Baseline calculations.
	•	Anomaly thresholds.
	•	Measurement units.
	•	Processing reproducibility.
Use known sample datasets and independently calculated expected results.
24.4 Risk tests
Test:
	•	Missing input variables.
	•	Conflicting evidence.
	•	Low-quality measurements.
	•	Isolated anomalies.
	•	Sustained anomalies.
	•	False positives.
	•	Event dismissal.
	•	Event reopening.
	•	Human verification.
24.5 Security tests
Test:
	•	Cross-organisation mine access.
	•	Cross-organisation document access.
	•	Forged mine IDs.
	•	Unauthorised event access.
	•	AI retrieval leakage.
	•	Storage object access.
	•	Background job scope.
	•	Privileged API exposure.
25. Hackathon demonstration data
The hackathon demonstration must be reproducible.
Do not rely on a live satellite provider response arriving at the exact moment judges test the application.
Prepare a clearly labelled demonstration mine with:
	•	A sample mine boundary.
	•	Several zones.
	•	Sample assets.
	•	Actual or appropriately licensed satellite source observations.
	•	A small set of derived measurements.
	•	Historical comparison records.
	•	At least one documented intelligence event.
	•	Supporting evidence references.
	•	A sample inspection record.
The demonstration dataset must be labelled as demonstration data.
If actual mine observations are not available, do not imply that synthetic measurements represent real mine conditions.
Use a controlled scenario to demonstrate the workflow:
	0.	Judge opens the demonstration mine.
	0.	Judge selects a monitoring zone.
	0.	SIMORA displays its latest available observations.
	0.	Judge opens a historical comparison.
	0.	SIMORA shows a detected change.
	0.	Judge opens the evidence supporting the change.
	0.	Judge asks SIMORA why the event was flagged.
	0.	CAIMEX receives a grounded prompt and produces an explanation.
	0.	SIMORA displays the evidence and limitations.
	0.	Judge can inspect the recorded model execution.
For the CAIMEX application, retain the actual prompt, actual response, routing information where available, and the team’s verification notes.
A prepared demonstration must not be presented as proof that the system has successfully performed live monitoring of a real operating mine.
26. Non-negotiable engineering rules
	0.	Do not treat satellite imagery as ground truth.
	0.	Do not treat an anomaly as an imminent hazard.
	0.	Do not treat missing data as a normal condition.
	0.	Do not generate scientific measurements using an LLM.
	0.	Do not expose mine information across organisations.
	0.	Do not download entire satellite scenes unnecessarily.
	0.	Do not discard data provenance.
	0.	Do not silently overwrite historical scientific outputs.
	0.	Do not mix measurements with incompatible units or processing versions.
	0.	Do not present AI-generated explanations as independently verified engineering assessments.
	0.	Do not imply that SIMORA guarantees mine safety.
	0.	Do not create a mine-wide average that hides important localised changes.
	0.	Do not label provisional boundaries as legally verified licence boundaries.
	0.	Do not claim advanced InSAR capabilities until they have been implemented and validated.
	0.	Do not display false confidence when evidence is incomplete.
27. Final implementation objective
When this architecture is implemented, SIMORA should possess a persistent, structured understanding of every authorised mine.
It should know:
	•	What exists.
	•	Where it exists.
	•	What has been observed.
	•	When it was observed.
	•	How it has changed.
	•	Which historical patterns are relevant.
	•	Which indicators deserve attention.
	•	What evidence supports an assessment.
	•	How reliable that evidence is.
	•	What additional information is needed.
	•	Which actions have been taken.
The system must be capable of moving from a satellite observation to a validated measurement, from a measurement to a meaningful intelligence event, and from that event to an evidence-grounded explanation and human action.
The objective is not to build another satellite dashboard. It is to build a persistent mine intelligence system whose conclusions can be inspected, reproduced, challenged and improved.
Claude Code must inspect the existing SIMORA repository before implementation, preserve working components, identify existing schemas and services, and produce a migration plan before making destructive database changes.
Implement the architecture incrementally. Do not create placeholder features and represent them as operational capabilities.
