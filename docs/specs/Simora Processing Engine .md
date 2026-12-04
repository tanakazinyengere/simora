Simora Processing Engine .md 

SIMORA — PROCESSING ENGINE & GEOSPATIAL INTELLIGENCE ARCHITECTURE
Product: SIMORA — Satellite Intelligence for Mining Operations, Risks, and Analytics Company: Simora Labs Document: Processing Engine & Geospatial Intelligence Architecture Priority: Critical Implementation: Open-source first, cloud-efficient, modular and production-oriented Primary geography: Zimbabwe Initial pilot regions: Filabusi, Gwanda and the Midlands Primary users: Mine operators, mining managers, EHS officers, mine inspectors and authorised government personnel.
 
⸻
 
1. THE PROCESSING ENGINE
1.1 Purpose
SIMORA must transform large volumes of satellite imagery, geospatial information, environmental observations and historical mine-site records into compact, continuously updated intelligence.
The engine must be capable of:
	•	Detecting physical changes around registered mining operations.
	•	Identifying unusual changes in vegetation, surface water, soil and land cover.
	•	Monitoring surface movement and deformation.
	•	Analysing rainfall accumulation and hydrological conditions.
	•	Identifying patterns that may indicate developing environmental or operational hazards.
	•	Comparing present conditions against historical and seasonal baselines.
	•	Combining multiple independent observations into a unified risk assessment.
	•	Producing geospatial evidence, confidence scores, historical trends and actionable intelligence.
	•	Delivering structured results to the SIMORA dashboard, alert system and AI assistant.
The engine must not process entire satellite archives unnecessarily. It must intelligently retrieve, crop, process, analyse and store only the information relevant to registered mine sites and their surrounding monitoring zones.
1.2 Core architectural principle
SIMORA uses a hybrid geospatial intelligence architecture.
It combines:
	0.	Optical remote sensing.
	0.	Synthetic Aperture Radar (SAR).
	0.	Interferometric SAR (InSAR).
	0.	Multispectral spectral-index analysis.
	0.	Hydrological and terrain analysis.
	0.	Multitemporal change detection.
	0.	Statistical anomaly detection.
	0.	Machine-learning-based classification.
	0.	Multisensor evidence fusion.
	0.	Explainable risk scoring.
These components must work together rather than operate as unrelated analytical tools.
The result is a single intelligence engine that maintains a historical understanding of each registered mining site.
 
⸻
 
2. TECHNOLOGY STACK
Use the following open-source technologies as the primary processing infrastructure.
2.1 Core geospatial processing
￼
2.2 Advanced processing
￼
2.3 Geospatial infrastructure
￼
All core software must be installable without commercial GIS licences.
Do not make ArcGIS, ENVI, ERDAS Imagine or proprietary remote-sensing software mandatory dependencies.
 
⸻
 
3. THE HYBRID PROCESSING ARCHITECTURE
The engine must operate through six interconnected processing layers.
Layer A — Data preparation and standardisation
Every incoming dataset must first pass through a standardisation process.
Responsibilities:
	•	Verify source and acquisition metadata.
	•	Verify acquisition date and processing baseline.
	•	Validate coordinate reference systems.
	•	Reproject datasets into the mine’s analysis coordinate system.
	•	Clip imagery to the mine boundary and associated monitoring zones.
	•	Align spatial resolution where necessary.
	•	Apply quality masks.
	•	Identify missing, invalid or corrupted pixels.
	•	Preserve the original source metadata.
	•	Generate a processing provenance record.
The system must never silently treat missing pixels as zero.
All measurements must retain their spatial resolution, temporal reference and source information.
Layer B — Optical remote sensing
Primary source: Sentinel-2 Level-2A.
Use atmospherically corrected surface reflectance and the supplied Scene Classification Layer.
Process the following indicators:
B1. Vegetation health — NDVI
Formula:
NDVI = (NIR - Red) / (NIR + Red)
Sentinel-2 bands:
	•	B08: Near Infrared.
	•	B04: Red.
Applications:
	•	Vegetation loss around mining operations.
	•	Disturbed land identification.
	•	Vegetation recovery monitoring.
	•	Long-term environmental rehabilitation monitoring.
B2. Surface moisture — NDMI
NDMI = (NIR - SWIR1) / (NIR + SWIR1)
Sentinel-2:
	•	B08: Near Infrared.
	•	B11: Shortwave Infrared.
Applications:
	•	Surface moisture changes.
	•	Moisture accumulation around disturbed areas.
	•	Changes in vegetation moisture.
	•	Supporting evidence for water-related risk assessment.
B3. Water extent — MNDWI
MNDWI = (Green - SWIR1) / (Green + SWIR1)
Sentinel-2:
	•	B03: Green.
	•	B11: Shortwave Infrared.
Applications:
	•	Water accumulation around open pits.
	•	Expansion of surface water bodies.
	•	Changes in tailings pond water extent.
	•	Water encroachment towards mine infrastructure.
	•	Changes in nearby streams and water bodies.
B4. Bare Soil Index — BSI
BSI = ((SWIR1 + Red) - (NIR + Blue)) / ((SWIR1 + Red) + (NIR + Blue))
Applications:
	•	Exposed soil detection.
	•	Land disturbance monitoring.
	•	Surface clearing.
	•	Changes around excavation zones.
	•	Monitoring disturbed land outside authorised operational boundaries.
B5. Normalised Burn Ratio — NBR
NBR = (NIR - SWIR2) / (NIR + SWIR2)
Applications:
	•	Land-cover disturbance.
	•	Vegetation damage.
	•	Environmental degradation.
	•	Distinguishing certain forms of surface disturbance.
Do not assume every spectral change represents mining activity. The engine must compare multiple indicators and historical context.
B6. Optical quality control
Use:
	•	Sentinel-2 Scene Classification Layer.
	•	Cloud masking.
	•	Cloud-shadow masking.
	•	Invalid-pixel detection.
	•	Observation coverage calculations.
	•	Temporal compositing.
Use median or quality-weighted composites when multiple observations are available.
Do not use cloudy or cloud-shadow-contaminated pixels as valid measurements.
 
⸻
 
Layer C — Radar and SAR processing
This layer is essential because Zimbabwe’s rainy season creates a significant limitation for optical satellite observations.
Primary source: Sentinel-1.
Unlike optical imagery, radar can provide observations in conditions where cloud cover prevents reliable optical measurements.
C1. Radar backscatter
Process:
	•	VV polarisation.
	•	VH polarisation.
	•	VV/VH relationships.
	•	Backscatter changes.
	•	Spatial texture.
	•	Temporal differences.
Applications:
	•	Surface disturbance.
	•	Changes in soil and surface moisture conditions.
	•	Changes around excavation areas.
	•	Water-related surface changes.
	•	Changes in mining infrastructure surroundings.
Use radiometrically terrain-corrected (RTC) products wherever available.
Where RTC products are unavailable, process Sentinel-1 GRD through the appropriate SAR preprocessing chain.
C2. Radar preprocessing
The preprocessing chain must support:
	0.	Orbit-file correction.
	0.	Thermal noise removal where applicable.
	0.	Border-noise handling.
	0.	Radiometric calibration.
	0.	Speckle filtering where appropriate.
	0.	Terrain correction.
	0.	Consistent spatial alignment.
	0.	Conversion into comparable backscatter measurements.
Never compare incompatible radar products without normalisation and quality checks.
C3. Radar change detection
Compare consecutive valid observations and historical baselines.
Calculate:
	•	Absolute backscatter change.
	•	Relative backscatter change.
	•	VV anomaly.
	•	VH anomaly.
	•	VV/VH anomaly.
	•	Local spatial texture changes.
The system should identify unusual changes rather than rely on a single fixed threshold.
Radar observations must also be interpreted with terrain, incidence angle, vegetation and acquisition geometry in mind.
 
⸻
 
Layer D — InSAR ground deformation intelligence
This is one of SIMORA’s most important advanced capabilities.
Implement an advanced deformation-monitoring module using:
	•	ISCE2.
	•	MintPy.
	•	Sentinel-1 Single Look Complex (SLC) imagery.
D1. Purpose
Monitor gradual ground-surface movement around:
	•	Open-pit mines.
	•	Underground mining areas where surface deformation is detectable.
	•	Tailings storage facilities.
	•	Waste-rock dumps.
	•	Mine infrastructure.
	•	Slopes and surrounding terrain.
D2. Processing methodology
Implement a Small Baseline Subset (SBAS) InSAR workflow.
The processing sequence:
	0.	Identify suitable Sentinel-1 SLC acquisitions.
	0.	Group observations by compatible orbit geometry.
	0.	Select suitable temporal and perpendicular baseline pairs.
	0.	Coregister compatible radar acquisitions.
	0.	Generate interferograms.
	0.	Estimate and remove topographic phase contributions.
	0.	Filter interferometric phase.
	0.	Perform phase unwrapping.
	0.	Apply atmospheric and noise corrections where supported.
	0.	Build the interferogram network.
	0.	Run MintPy time-series analysis.
	0.	Generate line-of-sight displacement measurements.
	0.	Calculate displacement velocity and temporal trends.
	0.	Identify spatially coherent deformation patterns.
	0.	Produce quality-controlled deformation products.
D3. Required outputs
	•	Ground displacement time series.
	•	Estimated line-of-sight velocity.
	•	Accumulated displacement.
	•	Spatial deformation patterns.
	•	Coherence measurements.
	•	Measurement quality indicators.
	•	Acquisition history.
	•	Processing confidence.
	•	Areas requiring additional investigation.
D4. Deformation alerts
The engine should identify:
	•	Sustained displacement trends.
	•	Changes in displacement rate.
	•	Localised deformation clusters.
	•	Spatially expanding deformation patterns.
	•	Deformation occurring near registered mine infrastructure.
Do not interpret one noisy displacement measurement as an impending collapse.
InSAR measurements are affected by atmospheric conditions, vegetation, surface decorrelation, viewing geometry and other errors.
The system must explicitly distinguish measured line-of-sight displacement from actual three-dimensional ground movement.
Important: SBAS processing is a computationally heavier analytical workflow. Run it asynchronously as a deep-analysis job, not as a synchronous request whenever a manager opens the dashboard.
 
⸻
 
Layer E — Hydrological and terrain intelligence
SIMORA must understand the relationship between rainfall, terrain, surface water and mining operations.
E1. Terrain datasets
Use:
	•	Copernicus DEM GLO-30.
	•	SRTM where historical or alternative coverage is needed.
Generate:
	•	Elevation.
	•	Slope.
	•	Aspect.
	•	Terrain curvature.
	•	Flow direction.
	•	Flow accumulation.
	•	Topographic Wetness Index (TWI).
	•	Local drainage networks.
Use WhiteboxTools or GRASS GIS for hydrological terrain operations.
E2. Rainfall intelligence
Integrate:
	•	CHIRPS rainfall datasets.
	•	NASA GPM IMERG.
	•	ERA5-Land where appropriate.
Calculate:
	•	Daily accumulated rainfall.
	•	Seven-day accumulated rainfall.
	•	Fourteen-day accumulated rainfall.
	•	Thirty-day accumulated rainfall.
	•	Rainfall anomaly against historical seasonal conditions.
	•	Antecedent precipitation indicators.
Use rainfall observations as contextual evidence, not as direct measurements of groundwater or pit stability.
E3. Surface water intelligence
Combine:
	•	Sentinel-2 MNDWI.
	•	Sentinel-1 water-related radar observations.
	•	Terrain-derived drainage.
	•	Rainfall accumulation.
	•	Historical water extent.
Identify:
	•	New water accumulation.
	•	Expansion of water bodies.
	•	Changes in drainage pathways.
	•	Water accumulation near pits.
	•	Potential runoff pathways towards mine infrastructure.
	•	Changes in tailings pond extent.
E4. Hydrological risk intelligence
For every registered monitoring zone, calculate:
	•	Rainfall anomaly.
	•	Surface-water anomaly.
	•	Terrain susceptibility indicators.
	•	Proximity to drainage.
	•	Historical water expansion.
	•	Observation confidence.
Produce a hydrological evidence profile for each zone.
The engine must not claim to have measured pit groundwater levels or dam pore pressure using satellite imagery. Those require appropriate ground instrumentation.
 
⸻
 
Layer F — Temporal intelligence and anomaly detection
This layer makes SIMORA more than a collection of satellite indices.
The system must learn the normal historical behaviour of each mining zone.
F1. Historical baselines
For every monitoring zone, maintain:
	•	Historical NDVI.
	•	Historical NDMI.
	•	Historical MNDWI.
	•	Historical BSI.
	•	Historical radar backscatter.
	•	Historical rainfall.
	•	Historical water extent.
	•	Historical land disturbance.
	•	Available InSAR measurements.
Build seasonal baselines using comparable periods.
Where sufficient historical observations exist, calculate:
	•	Seasonal median.
	•	Median absolute deviation (MAD).
	•	Standard deviation.
	•	Percentile ranges.
	•	Temporal trend.
	•	Historical anomaly frequency.
F2. Robust anomaly detection
Use robust statistical methods rather than simplistic absolute thresholds.
For an indicator X:
Robust Z-score = 0.6745 × (X - median(X)) / MAD(X)
This helps identify unusual observations without allowing extreme historical measurements to dominate the baseline.
Handle cases where MAD is zero or observations are insufficient.
F3. BFAST Monitor
Integrate BFAST Monitor for detecting structural changes in satellite time series.
Its purpose is to identify disturbances that deviate from established seasonal and trend behaviour.
Examples:
	•	Sudden vegetation decline.
	•	Persistent land disturbance.
	•	Unusual changes in surface conditions.
	•	Unexpected changes in historical mine-site behaviour.
Use the Python CDTS implementation where suitable.
BFAST must operate on quality-controlled time series and must not report a structural break when insufficient valid observations exist.
F4. Change-point detection
Implement additional change-point detection through the ruptures Python package.
Support methods such as:
	•	PELT.
	•	Binary segmentation.
	•	Window-based change detection.
These methods can identify significant shifts in time series and complement BFAST.
F5. Multitemporal comparison
Every new observation must be evaluated against:
	0.	The immediately preceding valid observation.
	0.	A short-term rolling baseline.
	0.	The same seasonal period in previous years.
	0.	The long-term historical baseline.
	0.	Relevant neighbouring monitoring zones.
This makes it possible to distinguish a genuine disturbance from normal seasonal variation.
 
⸻
 
4. THE SIMORA HYBRID INTELLIGENCE ENGINE
This is the central integration layer.
The optical, radar, deformation, hydrological and temporal modules must produce standardised evidence records.
These records feed a unified risk assessment engine.
4.1 Monitoring zones
Every mine must be divided into geospatial monitoring zones.
Examples:
	•	Open-pit boundaries.
	•	Underground mine surface areas.
	•	Tailings storage facilities.
	•	Waste-rock dumps.
	•	Mine access roads.
	•	Processing facilities.
	•	Nearby rivers and streams.
	•	Surrounding environmental buffer areas.
Each zone must have its own historical baseline and analytical profile.
The engine must not treat an entire mine as one undifferentiated polygon.
4.2 Evidence fusion
For each zone, generate an evidence vector.
Example:
{
  "zone_id": "zone_001",
  "observation_date": "2026-12-03",
  "optical": {
    "ndvi_anomaly": -2.1,
    "ndmi_anomaly": 1.8,
    "mndwi_change": 0.24,
    "bare_soil_change": 0.31,
    "quality": "valid"
  },
  "radar": {
    "vv_anomaly": 1.7,
    "vh_anomaly": 1.2,
    "quality": "valid"
  },
  "hydrology": {
    "rainfall_7d_anomaly": 2.0,
    "water_extent_change": 0.19
  },
  "deformation": {
    "available": false,
    "reason": "insufficient_valid_interferograms"
  },
  "temporal": {
    "structural_break": true,
    "baseline_observations": 24
  }
}
These are illustrative values, not actual observations or calibrated risk thresholds.
4.3 Cross-sensor confirmation
This is a critical SIMORA capability.
The engine should identify whether different independent datasets support the same developing pattern.
Example:
	•	Sentinel-2 identifies an increase in exposed soil.
	•	Sentinel-1 identifies a corresponding change in radar backscatter.
	•	Rainfall data identifies unusually high recent precipitation.
	•	Terrain analysis identifies a drainage pathway towards a mine excavation.
	•	Historical comparison identifies that the area has changed unusually compared with previous seasons.
Together, these observations create a stronger evidence profile than any single indicator.
Implement cross-sensor confirmation using:
	•	Spatial overlap.
	•	Temporal proximity.
	•	Measurement quality.
	•	Historical anomaly strength.
	•	Sensor independence.
	•	Physical relevance to the monitored hazard.
Do not simply count the number of indicators that changed.
Several indicators derived from the same Sentinel-2 image are correlated and must not be treated as independent confirmations.
4.4 Hazard-specific analytical profiles
Build separate evidence models for different hazards.
Profile A — Ground disturbance
Inputs:
	•	BSI.
	•	NDVI.
	•	Sentinel-1 backscatter.
	•	BFAST change detection.
	•	Mine boundary geometry.
	•	Historical land-cover change.
Outputs:
	•	Disturbance location.
	•	Disturbance extent.
	•	Change magnitude.
	•	First detected observation.
	•	Persistence.
	•	Proximity to authorised operational areas.
Profile B — Water accumulation and flooding
Inputs:
	•	MNDWI.
	•	Radar water indicators.
	•	Rainfall accumulation.
	•	Flow accumulation.
	•	Terrain slope.
	•	Historical water extent.
Outputs:
	•	New water extent.
	•	Water expansion.
	•	Proximity to pits and infrastructure.
	•	Potential runoff pathways.
	•	Rainfall context.
	•	Observation confidence.
Profile C — Surface deformation
Inputs:
	•	InSAR displacement.
	•	Deformation velocity.
	•	Temporal displacement trend.
	•	Coherence.
	•	Spatial deformation clusters.
Outputs:
	•	Displacement measurements.
	•	Deformation trend.
	•	Affected area.
	•	Measurement quality.
	•	Areas requiring geotechnical investigation.
Profile D — Environmental degradation
Inputs:
	•	NDVI.
	•	BSI.
	•	MNDWI.
	•	Historical land-cover observations.
	•	Water extent changes.
	•	Mine boundary and buffer geometry.
Outputs:
	•	Vegetation-loss patterns.
	•	Land disturbance.
	•	Water-body changes.
	•	Potential environmental impact zones.
	•	Rehabilitation monitoring indicators.
Satellite observations must not be presented as laboratory confirmation of water contamination. Chemical contamination requires appropriate water sampling and laboratory testing.
 
⸻
 
5. THE RISK SCORING ENGINE
SIMORA must have its own transparent, version-controlled risk assessment framework.
Do not let a language model calculate the underlying risk score.
5.1 Evidence normalisation
Convert supported indicators into comparable anomaly and severity measurements.
Each measurement must retain:
	•	Original value.
	•	Historical reference.
	•	Normalised anomaly.
	•	Observation date.
	•	Spatial resolution.
	•	Quality score.
	•	Processing version.
	•	Data source.
5.2 Hazard-specific scoring
Each hazard profile must have its own scoring methodology.
A general architecture:
R(h,z,t) = F(E, Q, T, S, B)
Where:
	•	h = hazard type.
	•	z = monitoring zone.
	•	t = observation time.
	•	E = observed evidence.
	•	Q = data quality.
	•	T = temporal persistence.
	•	S = spatial characteristics.
	•	B = historical baseline.
The function F must be implemented separately for each hazard class.
Avoid one universal weighted formula for all mining risks.
Weights and thresholds must be calibrated using validated historical events, domain expertise and ground observations.
5.3 Risk classification
Use four operational categories:
	•	Normal — no significant supported anomaly detected.
	•	Watch — unusual observations require monitoring.
	•	Elevated — multiple relevant indicators warrant inspection.
	•	Critical — validated evidence meets an approved escalation threshold and requires urgent human review.
A separate status must exist:
	•	Insufficient data — available observations cannot support a reliable assessment.
An insufficient-data result must never automatically become Normal.
5.4 Confidence calculation
Confidence must be separate from severity.
For example:
A site may have an elevated anomaly but low confidence because optical imagery is obscured by clouds and radar observations are unavailable.
The system must show both:
	•	Risk classification.
	•	Evidence confidence.
Confidence should consider:
	•	Observation freshness.
	•	Sensor quality.
	•	Valid pixel coverage.
	•	Historical baseline size.
	•	Sensor agreement.
	•	Measurement uncertainty.
	•	Processing quality.
Do not claim that an arbitrary percentage is a scientifically calibrated probability of mine collapse.
 
⸻
 
6. THE FAST PATH AND DEEP ANALYSIS PATH
The processing engine must provide two execution modes.
This is essential for balancing speed, analytical complexity and infrastructure costs.
6.1 Fast Path — Operational intelligence
This path handles routine monitoring and dashboard updates.
Triggered by:
	•	New Sentinel-1 GRD observations.
	•	New Sentinel-2 L2A observations.
	•	New rainfall observations.
	•	Scheduled baseline refreshes.
Processing sequence:
	0.	Discover new observations.
	0.	Check whether the observation intersects a registered mine.
	0.	Retrieve only relevant spatial assets.
	0.	Apply quality filtering.
	0.	Calculate spectral and radar indicators.
	0.	Compare against historical baselines.
	0.	Run lightweight anomaly detection.
	0.	Perform available cross-sensor comparisons.
	0.	Update zone-level evidence records.
	0.	Recalculate hazard profiles.
	0.	Generate alerts when thresholds are satisfied.
	0.	Update the dashboard.
Fast Path must prioritise incremental processing.
If a new observation arrives, the engine should not recompute ten years of historical imagery.
6.2 Deep Analysis Path — Advanced intelligence
This path performs computationally intensive analysis.
It handles:
	•	Historical time-series reconstruction.
	•	BFAST monitoring.
	•	Advanced change-point detection.
	•	InSAR processing.
	•	SBAS deformation analysis.
	•	Long-term land disturbance analysis.
	•	Historical environmental trend analysis.
	•	Model calibration.
	•	Spatial clustering.
Run these tasks asynchronously.
Results should update the same evidence and monitoring-zone records used by the Fast Path.
Deep Analysis should be scheduled intelligently according to:
	•	Data availability.
	•	Mine monitoring priority.
	•	Historical processing requirements.
	•	Computational resource availability.
	•	Subscription entitlements.
6.3 Processing orchestration
Use Celery with Redis for asynchronous job execution.
Create separate queues:
	•	satellite_discovery
	•	optical_processing
	•	radar_processing
	•	hydrology_processing
	•	timeseries_analysis
	•	insar_processing
	•	risk_fusion
	•	alert_generation
Each job must support:
	•	Retry policies.
	•	Idempotency.
	•	Processing status.
	•	Error reporting.
	•	Job priority.
	•	Execution timestamps.
	•	Provenance tracking.
Never allow a failed processing task to overwrite a previously valid result.
 
⸻
 
7. PERFORMANCE AND COMPUTATIONAL EFFICIENCY
SIMORA must be designed around efficient data access, not brute-force downloading.
7.1 Spatially restricted processing
Use the registered mine geometry to filter satellite observations.
Apply spatial intersection before retrieving raster assets.
Do not download full Sentinel scenes when only a small mining area is required.
7.2 Cloud-native processing
Use:
	•	STAC metadata.
	•	Cloud Optimized GeoTIFFs.
	•	HTTP range requests.
	•	Lazy Xarray operations.
	•	Dask chunking.
	•	Incremental raster processing.
The preferred workflow is:
STAC discovery → spatial filtering → asset selection → partial raster reads → chunked processing → compact analytical output.
7.3 Chunked execution
Use Dask for large raster arrays and time-series calculations.
Configure chunks based on:
	•	Raster dimensions.
	•	Number of bands.
	•	Time dimension.
	•	Available RAM.
	•	Processing operation.
Avoid loading entire satellite collections into memory.
Do not blindly increase worker counts. Monitor memory consumption and I/O contention.
7.4 Persistent analytical products
Persist reusable intermediate products:
	•	Cloud masks.
	•	Analysis-ready optical composites.
	•	Terrain derivatives.
	•	Radar backscatter products.
	•	Historical baselines.
	•	Time-series feature arrays.
Reuse them when new observations arrive.
7.5 Output minimisation
The frontend must never receive raw satellite datasets as its default data source.
The processing engine should output:
	•	Small JSON evidence records.
	•	GeoJSON geometries.
	•	Raster tile references.
	•	Time-series measurements.
	•	Alert records.
	•	Processing provenance.
Store large raster outputs separately.
This ensures that opening the dashboard does not trigger expensive satellite processing.
 
⸻
 
8. OUTPUT DATA CONTRACTS
Every processing module must produce standardised output.
8.1 Zone intelligence record
{
  "mine_id": "mine_001",
  "zone_id": "zone_001",
  "hazard_type": "water_accumulation",
  "status": "elevated",
  "confidence": "medium",
  "observation_date": "2026-12-03",
  "evidence": [],
  "historical_comparison": {},
  "spatial_extent": {},
  "recommended_inspection": [],
  "data_quality": {},
  "processing_version": "1.0.0"
}
8.2 Evidence record
Each evidence record must contain:
	•	Evidence ID.
	•	Mine ID.
	•	Zone ID.
	•	Sensor.
	•	Indicator.
	•	Measured value.
	•	Baseline value.
	•	Anomaly value.
	•	Observation date.
	•	Processing date.
	•	Spatial footprint.
	•	Quality assessment.
	•	Source product identifier.
	•	Processing algorithm and version.
8.3 Time-series record
Every indicator must be queryable by:
	•	Mine.
	•	Zone.
	•	Indicator.
	•	Observation date.
	•	Sensor.
	•	Processing version.
The frontend will use these records to populate historical calendars, charts and comparisons.
8.4 Provenance
Every result must be traceable to:
	•	Original source dataset.
	•	Satellite acquisition.
	•	Processing workflow.
	•	Algorithm version.
	•	Parameter configuration.
	•	Quality-control outcome.
	•	Processing timestamp.
The same input and processing configuration should produce reproducible outputs wherever the underlying software permits.
 
⸻
 
9. MINING-SPECIFIC INTELLIGENCE
The engine must not be a generic satellite analytics product with mining labels added afterwards.
Every monitoring zone must have a mining-specific analytical context.
9.1 Mining geometry
Maintain separate geometries for:
	•	Registered mining licence boundaries.
	•	Actual observed disturbance areas.
	•	Open pits.
	•	Underground workings where their locations are known.
	•	Tailings facilities.
	•	Waste-rock dumps.
	•	Mine infrastructure.
	•	Water bodies.
	•	Nearby settlements and drainage systems.
The system must distinguish licensed boundaries from observed operational footprints.
A satellite-detected disturbance outside a supplied licence boundary is an investigation flag, not proof of illegal mining.
9.2 Spatial relationships
Calculate relationships between hazards and mine assets:
	•	Distance to pits.
	•	Distance to tailings facilities.
	•	Distance to watercourses.
	•	Distance to mine infrastructure.
	•	Terrain connectivity.
	•	Upstream/downstream relationships.
	•	Overlapping monitoring zones.
These relationships are important when determining which observations are operationally relevant.
9.3 Historical site intelligence
Maintain a historical intelligence profile for every registered mine.
It should include:
	•	Historical surface changes.
	•	Vegetation trends.
	•	Water extent trends.
	•	Rainfall history.
	•	Recorded anomalies.
	•	InSAR deformation history where available.
	•	Previous alerts.
	•	Inspection records.
	•	Human-verified observations.
This creates a mine-specific intelligence system that becomes more useful as verified history accumulates.
 
⸻
 
10. AI INTEGRATION — CAIMEX
AI is a consumer of the processing engine’s evidence, not a replacement for the engine.
All model calls must use the CAIMEX integration defined in the AI architecture document.
10.1 Risk explanation
The processing engine sends structured evidence to the AI.
The AI generates:
	•	Plain-language explanations.
	•	Summaries of detected changes.
	•	Inspection recommendations.
	•	Morning safety briefing drafts.
	•	Management summaries.
	•	English, Shona and isiNdebele translations.
10.2 Ask SIMORA
The chatbot must query the analytical database through controlled tools.
Examples:
	•	Which mining zones experienced unusual water expansion this month?
	•	Which sites have the highest number of unresolved alerts?
	•	Show me the vegetation changes around this tailings facility.
	•	Compare this mine’s rainfall and surface-water observations with last season.
	•	What changed around this open pit during the last 30 days?
The AI must retrieve actual records before answering.
It must never invent satellite measurements, historical observations or hazard classifications.
10.3 Document intelligence
Managers must be able to upload operational documents and ask AI to:
	•	Summarise inspection records.
	•	Draft safety briefings.
	•	Generate environmental monitoring reports.
	•	Compare documents against supplied SIMORA evidence.
	•	Prepare compliance-report drafts.
	•	Generate PDF management summaries.
All documents must preserve source references and clearly distinguish observed satellite evidence from user-supplied information.
 
⸻
 
11. SECURITY AND PROCESSING ISOLATION
Every processing operation must be associated with an authorised mine.
Enforce:
	•	Tenant isolation.
	•	Mine-level access control.
	•	Registered mine ownership.
	•	Licence verification status.
	•	Role-based permissions.
	•	Processing-job ownership.
	•	Output access restrictions.
A user must not retrieve another organisation’s satellite analysis merely by changing a mine ID in an API request.
Public satellite imagery does not make private mine intelligence public.
 
⸻
 
12. IMPLEMENTATION PRIORITIES
Build the engine in the following sequence.
Phase 1 — Core analytical engine
Implement:
	0.	STAC discovery.
	0.	Mine geometry filtering.
	0.	Sentinel-2 L2A processing.
	0.	Sentinel-1 RTC processing.
	0.	NDVI, NDMI, MNDWI and BSI.
	0.	Rainfall integration.
	0.	Historical baselines.
	0.	Robust anomaly detection.
	0.	Zone-level evidence fusion.
	0.	Structured JSON outputs.
This must become the first working end-to-end pipeline.
Phase 2 — Advanced temporal intelligence
Implement:
	0.	Seasonal baseline models.
	0.	BFAST Monitor.
	0.	CDTS integration.
	0.	Change-point detection.
	0.	Persistent disturbance tracking.
	0.	Historical comparisons.
	0.	Cross-sensor confirmation.
Phase 3 — InSAR deformation intelligence
Implement:
	0.	Sentinel-1 SLC discovery.
	0.	Orbit and baseline selection.
	0.	ISCE2 processing.
	0.	Interferogram generation.
	0.	MintPy integration.
	0.	Displacement time series.
	0.	Deformation anomaly detection.
	0.	Quality-controlled deformation outputs.
Phase 4 — Advanced hydrological intelligence
Implement:
	0.	DEM processing.
	0.	Flow accumulation.
	0.	Drainage analysis.
	0.	Terrain susceptibility indicators.
	0.	Rainfall anomaly analysis.
	0.	Water extent change detection.
	0.	Mine-specific hydrological profiles.
Phase 5 — Unified intelligence
Implement:
	0.	Hazard-specific evidence models.
	0.	Risk classification.
	0.	Confidence calculation.
	0.	Alert prioritisation.
	0.	Historical intelligence profiles.
	0.	AI evidence integration.
	0.	Report generation.
 
⸻
 
13. ACCEPTANCE CRITERIA
The processing engine is not complete merely because it can calculate NDVI.
It must demonstrate:
	•	Automatic discovery of new satellite observations.
	•	Spatial filtering against registered mine boundaries.
	•	Processing without downloading entire satellite archives.
	•	Correct handling of cloud-contaminated observations.
	•	Repeatable spectral-index calculations.
	•	Sentinel-1 and Sentinel-2 analytical integration.
	•	Historical baseline comparisons.
	•	Anomaly detection.
	•	Mine-zone evidence fusion.
	•	Separate severity and confidence outputs.
	•	Asynchronous deep-processing jobs.
	•	Traceable processing provenance.
	•	Reliable structured API outputs.
	•	Tenant-isolated results.
	•	Graceful handling of missing observations.
	•	No AI-generated or fabricated measurements.
For InSAR, acceptance additionally requires a successful time-series processing demonstration with suitable acquisitions and documented quality checks.
 
⸻
 
14. NON-NEGOTIABLE ENGINEERING RULES
	0.	Never download entire satellite archives unnecessarily.
	0.	Never recompute historical data when incremental processing is sufficient.
	0.	Never treat missing data as zero.
	0.	Never treat cloud-obscured pixels as valid observations.
	0.	Never confuse spectral change with confirmed physical damage.
	0.	Never confuse satellite-derived surface water with groundwater measurements.
	0.	Never present InSAR line-of-sight measurements as three-dimensional displacement.
	0.	Never use AI as the source of numerical risk measurements.
	0.	Never generate an alert without traceable supporting evidence.
	0.	Never classify insufficient observations as Normal.
	0.	Never treat an anomaly as proof of a mine collapse.
	0.	Never expose one organisation’s mine intelligence to another organisation.
	0.	Never silently replace previously validated outputs with failed processing results.
	0.	Maintain algorithm versioning and reproducible processing configurations.
	0.	Design every processing module to be independently testable and replaceable.
 
⸻
 
15. FINAL ENGINEERING DIRECTIVE
Build SIMORA as a modular, hybrid satellite-intelligence processing platform.
The engine must combine multispectral analysis, SAR, InSAR, hydrological modelling, terrain intelligence, time-series analysis and evidence fusion into one coherent system.
The architecture must be computationally efficient, asynchronous, incremental, explainable and capable of scaling from a handful of Zimbabwean mining sites to a national mining-monitoring platform.
The initial implementation must prioritise a working optical + radar + hydrological + temporal processing pipeline. The advanced InSAR subsystem must be architected from the beginning but implemented as an independently executable deep-analysis service.
Do not build superficial mock processing.
Do not substitute random numbers for satellite measurements.
Do not claim that the system can predict every collapse.
Build a real geospatial processing engine that can identify measurable changes, establish historical context, quantify uncertainty and deliver evidence that mining professionals can investigate.

SIMORA’s competitive advantage is not access to satellite images. It is the ability to combine multiple independent sources of geospatial evidence into continuous, mine-specific operational intelligence.
SIMORA — See the risk before it becomes a disaster.
