Simora Operational ArchSpec .md

SIMORA — OPERATIONAL INTELLIGENCE ARCHITECTURE
Mining Intelligence Taxonomy, Dashboard Hierarchy, Advanced Analytics & Decision Support
Product: SIMORA — Satellite Intelligence for Mining Operations, Risks, and Analytics Company: Simora Labs Document: 05 — Operational Intelligence Architecture Classification: Core Product Architecture Priority: Critical Target market: Mining companies, small-scale mining operators, medium-sized mining operations, large mining organisations, EHS departments and authorised government institutions.
 
⸻
 
1. PRODUCT DESIGN PHILOSOPHY
SIMORA must present mining intelligence in a way that feels as intuitive as opening a modern weather application.
The user should not need to understand GIS, remote sensing, satellite bands, geospatial databases or statistical algorithms to understand the condition of their mining operation.
The interface must translate complex analytical outputs into an understandable operational experience.
However, unlike a weather application, SIMORA operates in a safety-sensitive industrial environment.
Its interface must therefore prioritise:
	0.	Human safety.
	0.	Critical operational hazards.
	0.	Developing environmental and geotechnical risks.
	0.	Operational conditions.
	0.	Regulatory and environmental performance.
	0.	Historical intelligence.
	0.	Predictive and strategic insights.
The application must be information-dense internally but visually minimal externally.
Design principle: Complex intelligence underneath. Simple decisions on the surface.
1.1 Three levels of information
SIMORA must organise all intelligence into three progressively deeper levels.
Level 1 — Operational Overview
The immediate condition of the mine.
The user should understand:
	•	Is the mine operating under normal monitored conditions?
	•	Are there developing hazards?
	•	Which areas require attention?
	•	What has changed recently?
	•	What requires action today?
Level 2 — Category Intelligence
Detailed information about a particular operational or environmental category.
Examples:
	•	Ground stability.
	•	Water and hydrology.
	•	Tailings integrity.
	•	Environmental conditions.
	•	Mining footprint.
	•	Weather exposure.
Level 3 — Analytical Intelligence
The deeper technical information behind individual measurements.
Examples:
	•	Historical anomaly distributions.
	•	Satellite observation timelines.
	•	InSAR displacement measurements.
	•	Seasonal decomposition.
	•	Rainfall correlations.
	•	Spatial change maps.
	•	Sensor agreement.
	•	Model confidence.
	•	Historical comparisons.
	•	Supporting evidence and processing provenance.
Do not expose Level 3 information unnecessarily on the main dashboard.
 
⸻
 
2. MASTER MINING INTELLIGENCE TAXONOMY
SIMORA must use a standardised taxonomy across the backend, dashboard, reports, alerts and AI assistant.
The following are the primary intelligence domains.
￼
Priority indicates the default dashboard hierarchy, not an assertion that every P0 observation is more dangerous than every P1 observation.
A validated critical hazard always overrides the ordinary display order.
The interface must also support organisation-specific configurations.
 
⸻
 
3. LEVEL 1 — THE MAIN OPERATIONAL DASHBOARD
This is SIMORA’s equivalent of the Google Weather opening screen.
It must provide a clear understanding of the mine without requiring navigation through multiple screens.
3.1 Mine identity and location
At the top:
	•	Mine name.
	•	Mine location.
	•	Mining operation type.
	•	Current monitoring status.
	•	Last successful satellite observation.
	•	Next expected observation window.
	•	Data freshness indicator.
Users managing multiple mines must be able to switch between registered sites.
3.2 Primary intelligence indicator
The largest visual element should communicate the mine’s current monitored condition.
Display:
	•	Overall operational risk status.
	•	Current assessment period.
	•	Main contributing hazard.
	•	Confidence in the assessment.
	•	Last assessment timestamp.
Example:
Mine condition
ELEVATED ATTENTION
Surface-water expansion detected around the eastern monitoring zone following recent rainfall.
Illustrative example. Not a real mine assessment.
Do not display a universal numerical risk score as though it were a scientifically established probability of an accident.
A composite management status may be calculated, but individual hazard classifications must remain independently visible.
3.3 Immediate intelligence summary
Immediately underneath:
Display three to five of the most important current observations.
Examples:
	•	Water extent increased around an open pit.
	•	Unusual ground-surface change detected.
	•	Vegetation disturbance expanded outside the historical footprint.
	•	Rainfall accumulation exceeded the seasonal reference.
	•	Tailings monitoring requires an updated inspection.
Only show observations supported by actual evidence.
3.4 Critical alerts
If an urgent alert exists, it must take precedence over ordinary dashboard content.
An alert card must contain:
	•	Hazard.
	•	Affected zone.
	•	Severity.
	•	Detection date.
	•	Evidence freshness.
	•	Confidence.
	•	Required action.
	•	Responsible team.
	•	Acknowledgement status.
The user must be able to open the affected location directly.
 
⸻
 
4. LEVEL 2 — THE PRIMARY INTELLIGENCE FEED
The main dashboard must transition into a vertically scrollable intelligence feed.
Do not create nine separate tabs for nine intelligence categories.
Use a continuous, carefully prioritised experience.
The default order is:
	0.	Critical alerts.
	0.	Ground stability.
	0.	Water and hydrology.
	0.	Tailings and waste facilities.
	0.	Mining footprint.
	0.	Environmental health.
	0.	Weather exposure.
	0.	Compliance and rehabilitation.
	0.	Operational intelligence.
Each category must have a compact summary widget.
The user can expand any widget into its dedicated analytical view.
The system must support personalised widget visibility without allowing users to hide mandatory critical alerts.
 
⸻
 
5. CATEGORY 01 — SAFETY & CRITICAL HAZARDS
Priority: P0
This category is the operational safety layer.
It brings together evidence from the other analytical categories and identifies conditions that require human intervention.
It is not a replacement for statutory safety systems, onsite inspections or qualified mine safety professionals.
5.1 Subcategories
A. Ground-collapse indicators
	•	Surface deformation.
	•	Localised subsidence.
	•	Changes in surface elevation.
	•	Land disturbance.
	•	Deformation acceleration.
	•	Spatial clustering of anomalies.
	•	Changes around known shafts and pits.
B. Slope instability indicators
	•	Surface displacement.
	•	Slope-related deformation.
	•	Terrain gradient.
	•	Persistent movement patterns.
	•	Rainfall-associated changes.
	•	Spatial extent of observed anomalies.
C. Water-related hazards
	•	Rainfall accumulation.
	•	Surface-water expansion.
	•	Drainage changes.
	•	Water accumulation near pits.
	•	Potential runoff pathways.
	•	Historical flooding patterns.
D. Mine infrastructure exposure
	•	Changes near roads.
	•	Changes near processing infrastructure.
	•	Changes near tailings facilities.
	•	Nearby watercourse exposure.
	•	Disturbance around operational infrastructure.
E. Unresolved safety observations
	•	Unacknowledged alerts.
	•	Overdue inspections.
	•	Unresolved high-priority observations.
	•	Repeated anomalies.
	•	Missing critical monitoring data.
5.2 Dashboard widgets
	•	Critical alerts.
	•	High-priority zones.
	•	New safety observations.
	•	Unresolved actions.
	•	Ground movement summary.
	•	Rainfall-related exposure.
5.3 Analytical models
Use:
	•	Bayesian hazard networks.
	•	Spatiotemporal anomaly detection.
	•	Robust multivariate anomaly detection.
	•	Change-point detection.
	•	Spatial clustering.
	•	Cross-sensor evidence fusion.
	•	Dynamic hazard-state estimation.
The safety category must reference the supporting hazard records rather than generate an independent, untraceable risk score.
 
⸻
 
6. CATEGORY 02 — GROUND STABILITY & GEOTECHNICAL INTELLIGENCE
Priority: P1
This category monitors measurable surface changes that may be relevant to geotechnical investigations.
6.1 Subcategories
A. Ground deformation
Measurements:
	•	Line-of-sight displacement.
	•	Displacement velocity.
	•	Accumulated displacement.
	•	Displacement acceleration.
	•	Temporal coherence.
	•	Spatial deformation extent.
Sources:
	•	Sentinel-1 SLC.
	•	InSAR.
	•	MintPy.
	•	ISCE2.
B. Surface disturbance
Measurements:
	•	Bare-soil expansion.
	•	Vegetation loss.
	•	Radar backscatter changes.
	•	Surface texture anomalies.
	•	Historical disturbance patterns.
Sources:
	•	Sentinel-2.
	•	Sentinel-1.
	•	Landsat.
C. Slope and terrain
Measurements:
	•	Slope gradient.
	•	Terrain curvature.
	•	Elevation differences where suitable data exists.
	•	Drainage relationships.
	•	Terrain susceptibility indicators.
Sources:
	•	Copernicus DEM.
	•	SRTM.
	•	WhiteboxTools.
	•	GRASS GIS.
D. Historical deformation
Measurements:
	•	Long-term displacement trends.
	•	Seasonal deformation patterns.
	•	Change points.
	•	Persistent movement clusters.
	•	Historical observation coverage.
6.2 Primary widgets
Ground Movement
Current measured deformation and trend.
Surface Stability
Changes detected around monitored areas.
Slope Exposure
Terrain and observed changes around designated slopes.
Historical Movement
A historical displacement timeline.
Areas Requiring Investigation
Spatially identified anomalies requiring qualified review.
6.3 Advanced analytical methods
	•	SBAS-InSAR.
	•	Persistent Scatterer InSAR.
	•	Distributed Scatterer InSAR where supported.
	•	Spatial-temporal deformation clustering.
	•	Robust trend estimation.
	•	Kalman filtering for noisy time-series estimation.
	•	Change-point detection.
	•	Bayesian state estimation.
Implement multiple InSAR approaches as interchangeable analytical modules. Their suitability depends on surface conditions, coherence and available acquisitions.
Do not infer deep underground structural integrity from surface deformation alone.
 
⸻
 
7. CATEGORY 03 — WATER, HYDROLOGY & FLOODING
Priority: P1
Water is a major mining operational and environmental concern.
This category monitors the relationship between rainfall, terrain, surface-water extent and mining infrastructure.
7.1 Subcategories
A. Rainfall intelligence
	•	Daily rainfall.
	•	Seven-day rainfall accumulation.
	•	Fourteen-day accumulation.
	•	Thirty-day accumulation.
	•	Seasonal rainfall anomaly.
	•	Extreme rainfall events.
	•	Antecedent precipitation.
B. Surface-water monitoring
	•	Surface-water extent.
	•	New water-body detection.
	•	Water expansion.
	•	Water contraction.
	•	Water proximity to pits.
	•	Water proximity to tailings facilities.
	•	Water proximity to rivers.
C. Drainage intelligence
	•	Flow direction.
	•	Flow accumulation.
	•	Catchment boundaries.
	•	Drainage connectivity.
	•	Runoff pathways.
	•	Terrain-derived water accumulation zones.
D. Water exposure
	•	Flood exposure.
	•	Pit water accumulation.
	•	Drainage interference.
	•	Water encroachment.
	•	Historical flooding.
E. Water quality monitoring
This requires a separate evidence source.
Support integration of:
	•	Field sampling.
	•	Laboratory measurements.
	•	pH.
	•	Electrical conductivity.
	•	Turbidity.
	•	Dissolved oxygen.
	•	Suspended solids.
	•	Selected dissolved metals.
	•	Other parameters required by the mine’s environmental programme.
Satellite imagery can support the identification of water-body changes and some optical water-quality proxies, but it cannot independently confirm chemical contamination.
7.2 Primary widgets
	•	Rainfall accumulation.
	•	Surface-water extent.
	•	Flood exposure.
	•	Water-body changes.
	•	Drainage conditions.
	•	Water-quality sampling results.
	•	Historical water trends.
7.3 Advanced mathematics
Antecedent precipitation index
Use an exponentially decaying rainfall history:
API(t) = P(t) + kAPI(t-1)
Where:
	•	P(t) = rainfall at time t.
	•	k = decay factor between zero and one.
Maintain multiple decay periods to represent short-term and longer-term rainfall influence.
Standardised precipitation anomaly
Calculate precipitation anomalies against seasonal climatology:
Zp = (P - μseason) / σseason
Use robust alternatives when the historical distribution is strongly non-normal.
Water extent change
Calculate:
ΔA = A(t) - A(t-1)
Also calculate relative expansion:
Ew = [A(t) - Abaseline] / max(Abaseline, ε)
Use spatial overlap and polygon matching to distinguish expansion of an existing water body from the appearance of a new one.
Hydrological connectivity
Use terrain-derived flow networks to determine whether a monitored water anomaly is hydrologically connected to a mine asset.
Do not rely solely on straight-line distance.
 
⸻
 
8. CATEGORY 04 — TAILINGS & WASTE FACILITY INTELLIGENCE
Priority: P1
This category requires its own dedicated monitoring architecture.
Tailings storage facilities are complex engineered structures. SIMORA must not present a satellite-derived surface observation as a complete engineering assessment of structural integrity.
8.1 Subcategories
A. Tailings surface deformation
	•	InSAR displacement.
	•	Displacement velocity.
	•	Spatial deformation patterns.
	•	Persistent movement.
	•	Measurement coherence.
	•	Historical deformation trends.
B. Water management
	•	Pond extent.
	•	Water expansion.
	•	Water distribution.
	•	Surface-water changes.
	•	Rainfall accumulation.
	•	Drainage relationships.
C. Embankment surroundings
	•	Surface disturbance.
	•	Vegetation changes.
	•	Erosion-related surface changes.
	•	Changes around drainage infrastructure.
	•	Terrain and slope context.
D. Environmental exposure
	•	Nearby watercourses.
	•	Potential downstream pathways.
	•	Vegetation changes.
	•	Land disturbance.
	•	Surface-water changes.
E. Instrumentation integration
Provide integration points for:
	•	Piezometers.
	•	GNSS.
	•	Survey measurements.
	•	Inclinometers.
	•	Ground-based radar.
	•	Seepage observations.
	•	Manual inspection records.
These instruments provide important measurements that satellites cannot directly replace.
8.2 Widgets
	•	Tailings monitoring status.
	•	Deformation trends.
	•	Pond extent.
	•	Rainfall exposure.
	•	Instrumentation status.
	•	Open inspections.
	•	Trigger Action Response Plan (TARP) status.
8.3 TARP integration
Support configurable trigger levels.
Every trigger must include:
	•	Facility.
	•	Monitoring parameter.
	•	Measurement source.
	•	Baseline.
	•	Trigger threshold.
	•	Current measurement.
	•	Trigger level.
	•	Required action.
	•	Responsible person.
	•	Due date.
	•	Escalation status.
Use the mine’s approved engineering thresholds.
SIMORA must never invent generic dam-stability thresholds.
 
⸻
 
9. CATEGORY 05 — MINING FOOTPRINT & LAND DISTURBANCE
Priority: P2
This category provides a spatial understanding of mining activity and changes to the mine’s physical footprint.
9.1 Subcategories
A. Excavation changes
	•	New excavation signatures.
	•	Open-pit expansion.
	•	Changes to excavation boundaries.
	•	Historical excavation progression.
B. Surface disturbance
	•	Bare-soil expansion.
	•	Vegetation removal.
	•	Land-cover conversion.
	•	Disturbed area persistence.
C. Licence-boundary monitoring
	•	Registered licence geometry.
	•	Observed operational footprint.
	•	Disturbance outside supplied boundaries.
	•	Boundary proximity.
	•	Historical changes.
D. Mine infrastructure
	•	Roads.
	•	Processing areas.
	•	Waste-rock dumps.
	•	Stockpiles.
	•	Operational clearings.
E. Rehabilitation
	•	Vegetation recovery.
	•	Disturbed-area reduction.
	•	Land-cover recovery.
	•	Historical rehabilitation progress.
9.2 Widgets
	•	Mine footprint.
	•	New disturbance.
	•	Boundary observations.
	•	Excavation expansion.
	•	Rehabilitated areas.
	•	Historical land change.
9.3 Algorithms
	•	Spectral change detection.
	•	Object-based image analysis.
	•	Image segmentation.
	•	Multitemporal classification.
	•	Land-cover transition matrices.
	•	Spatial overlay analysis.
	•	Polygon change tracking.
A boundary anomaly is an investigation flag, not proof of unlawful activity.
 
⸻
 
10. CATEGORY 06 — ENVIRONMENTAL HEALTH
Priority: P2
This category tracks the environmental footprint of mining activities.
10.1 Subcategories
A. Vegetation health
	•	NDVI.
	•	EVI.
	•	NDMI.
	•	Vegetation anomalies.
	•	Vegetation recovery.
	•	Seasonal vegetation trends.
B. Land degradation
	•	Bare-soil expansion.
	•	Land-cover transitions.
	•	Erosion-related surface changes.
	•	Persistent disturbance.
	•	Rehabilitation performance.
C. Water-body environmental changes
	•	Surface-water expansion.
	•	Water-body contraction.
	•	Sediment-related optical proxies.
	•	Changes near streams and rivers.
D. Air and dust monitoring
Support integration with external instruments and air-quality datasets:
	•	PM2.5.
	•	PM10.
	•	Dust deposition.
	•	Wind speed.
	•	Wind direction.
	•	Other available particulate measurements.
Satellite-derived aerosol information must not be presented as direct measurements of ground-level dust exposure.
E. Biodiversity and land cover
	•	Habitat change.
	•	Vegetation cover.
	•	Land-cover conversion.
	•	Protected-area proximity.
	•	Rehabilitation trends.
F. Environmental sampling
	•	Water laboratory results.
	•	Soil sampling.
	•	Sediment sampling.
	•	Field inspection observations.
10.2 Widgets
	•	Vegetation health.
	•	Environmental change.
	•	Land rehabilitation.
	•	Water monitoring.
	•	Air-quality readings.
	•	Environmental sampling history.
10.3 Advanced methods
	•	Spectral mixture analysis.
	•	Land-cover classification.
	•	Temporal segmentation.
	•	Spatial autocorrelation.
	•	Vegetation trend decomposition.
	•	Anomaly persistence analysis.
	•	Multispectral classification.
For selected mineralogical or soil-analysis applications, investigate PRISMA and EnMAP hyperspectral data as an advanced optional module. Do not make them mandatory for routine monitoring.
 
⸻
 
11. CATEGORY 07 — WEATHER & CLIMATE EXPOSURE
Priority: P2
This category should feel closest to the weather application inspiration.
It provides environmental context for operational planning.
11.1 Subcategories
A. Current conditions
	•	Temperature.
	•	Rainfall.
	•	Humidity.
	•	Wind speed.
	•	Wind direction.
	•	Cloud cover.
	•	Atmospheric conditions.
B. Hourly forecast
	•	Temperature.
	•	Precipitation probability.
	•	Rainfall forecast.
	•	Wind.
	•	Humidity.
C. Daily forecast
	•	Maximum temperature.
	•	Minimum temperature.
	•	Rainfall.
	•	Wind.
	•	Severe-weather indicators.
D. Historical weather
	•	Rainfall history.
	•	Seasonal comparisons.
	•	Temperature trends.
	•	Extreme-weather records.
E. Mining exposure
	•	Heavy rainfall exposure.
	•	Flooding conditions.
	•	Heat exposure.
	•	Dust-generating wind conditions.
	•	Weather-related access restrictions.
	•	Potential weather impacts on field operations.
11.2 Widgets
	•	Current conditions.
	•	Next 24 hours.
	•	Seven-day forecast.
	•	Rainfall accumulation.
	•	Wind conditions.
	•	Heat exposure.
	•	Historical rainfall comparison.
Use reputable meteorological APIs and datasets. Satellite-derived rainfall estimates, weather forecasts and observed mine-site measurements must remain separately labelled.
 
⸻
 
12. CATEGORY 08 — COMPLIANCE & REHABILITATION
Priority: P3
This category supports management and regulatory reporting.
It is not an automatic declaration of legal compliance.
12.1 Subcategories
	•	Mining licence boundaries.
	•	Environmental monitoring obligations.
	•	Rehabilitation progress.
	•	Water monitoring records.
	•	Tailings monitoring records.
	•	Environmental inspection history.
	•	Open corrective actions.
	•	Reporting deadlines.
	•	Historical evidence.
	•	Regulatory document management.
12.2 Widgets
	•	Compliance overview.
	•	Upcoming reporting deadlines.
	•	Open corrective actions.
	•	Rehabilitation progress.
	•	Environmental monitoring records.
	•	Inspection history.
12.3 Document intelligence
Allow managers to:
	•	Upload environmental reports.
	•	Generate monitoring summaries.
	•	Compare observations with reporting periods.
	•	Draft inspection reports.
	•	Generate PDF summaries.
	•	Maintain evidence attachments.
All AI-generated documents must be marked as drafts until approved by an authorised person.
 
⸻
 
13. CATEGORY 09 — OPERATIONAL INTELLIGENCE
Priority: P3
This is the management analytics layer.
It combines information from the entire platform.
13.1 Subcategories
A. Mine-wide performance
	•	Current risk distribution.
	•	Monitoring coverage.
	•	Alert trends.
	•	Unresolved observations.
	•	Historical performance.
B. Operational exposure
	•	Affected zones.
	•	Infrastructure proximity.
	•	Environmental exposure.
	•	Weather-related disruptions.
C. Historical comparisons
	•	Week over week.
	•	Month over month.
	•	Quarter over quarter.
	•	Seasonal comparisons.
	•	Year over year.
D. Predictive intelligence
	•	Developing anomalies.
	•	Historical patterns.
	•	Expected observation windows.
	•	Model-generated scenario estimates.
	•	Areas requiring closer monitoring.
E. Management performance
	•	Alert response times.
	•	Inspection completion.
	•	Overdue actions.
	•	Repeated unresolved observations.
	•	Monitoring programme coverage.
13.2 Widgets
	•	Mine performance.
	•	Risk distribution.
	•	Historical trends.
	•	Alert response.
	•	Inspection performance.
	•	Monitoring coverage.
	•	Predictive insights.
 
⸻
 
14. ADVANCED MATHEMATICAL INTELLIGENCE FRAMEWORK
This section establishes the mathematical foundation of SIMORA.
The engine must go beyond simple weighted averages and fixed thresholds.
Implement a layered mathematical framework in which different models solve different analytical problems.
14.1 Robust statistical normalisation
For each monitored indicator, establish a historical reference distribution.
Use:
Median:
m = median(X)
Median Absolute Deviation:
MAD = median(|Xi - m|)
Robust anomaly score:
Zr = 0.67448975 × (Xt - m) / MAD
When MAD approaches zero, use an appropriate scale estimator or a defined fallback.
Calculate separate baselines for comparable seasonal periods.
Do not compare December vegetation conditions directly against an annual average without seasonal context.
14.2 Seasonal-trend decomposition
Implement seasonal-trend decomposition using LOESS (STL).
Represent an observation as:
X(t) = T(t) + S(t) + R(t)
Where:
	•	T(t) = long-term trend.
	•	S(t) = seasonal component.
	•	R(t) = residual component.
Use the residual component to identify unusual behaviour after accounting for normal seasonal variation.
For indicators with non-linear trends or structural breaks, use BFAST.
14.3 Multivariate anomaly detection
Individual anomalies do not necessarily indicate a meaningful hazard.
SIMORA must analyse combinations of observations.
Use the robust Mahalanobis distance:
D²(x) = (x - μ)ᵀ Σ⁻¹ (x - μ)
Where:
	•	x = current multivariate observation.
	•	μ = historical reference vector.
	•	Σ = covariance matrix.
Use robust covariance estimation, such as Minimum Covariance Determinant, where the sample size and data characteristics support it.
This can identify unusual combinations of:
	•	Vegetation loss.
	•	Surface-water changes.
	•	Radar backscatter.
	•	Rainfall.
	•	Deformation.
Handle missing indicators through an explicit missing-data strategy. Never substitute arbitrary zero values.
14.4 Bayesian evidence fusion
Implement hazard-specific Bayesian networks.
For a hazard H and evidence E:
P(H | E) = P(E | H)P(H) / P(E)
For multiple evidence sources, use a Bayesian network that models their dependencies.
Do not assume optical indices derived from the same satellite scene are statistically independent.
The network should account for:
	•	Prior site susceptibility.
	•	Observed anomalies.
	•	Measurement quality.
	•	Sensor availability.
	•	Temporal persistence.
	•	Spatial relationships.
	•	Ground-verified evidence.
Use hierarchical models to allow site-specific parameters while sharing validated information across comparable sites.
Important: Bayesian probabilities must only be presented as calibrated event probabilities if sufficient validated historical labels exist. Otherwise, expose a model-supported evidence assessment rather than a false probability of collapse.
14.5 Dynamic temporal state modelling
Implement state-space models for indicators that evolve over time.
General form:
x(t) = F x(t-1) + w(t)
y(t) = H x(t) + v(t)
Where:
	•	x(t) = hidden state.
	•	F = state transition matrix.
	•	y(t) = observed measurement.
	•	H = observation matrix.
	•	w(t) = process noise.
	•	v(t) = measurement noise.
Use Kalman filters for appropriate approximately linear systems.
Use Extended or Unscented Kalman filters where supported nonlinear dynamics justify them.
For non-Gaussian or highly nonlinear situations, evaluate particle filtering.
The purpose is to estimate evolving conditions while accounting for noisy and intermittent observations.
Do not interpolate missing satellite acquisitions as though they were real measurements.
14.6 Change detection and sequential monitoring
Implement:
	•	CUSUM.
	•	EWMA.
	•	PELT.
	•	Bayesian online change-point detection.
	•	BFAST Monitor.
EWMA:
Z(t) = λX(t) + (1 - λ)Z(t-1)
CUSUM:
C⁺(t) = max(0, C⁺(t-1) + Xt - μ₀ - k)
C⁻(t) = max(0, C⁻(t-1) + μ₀ - Xt - k)
These methods help identify persistent departures from historical behaviour.
Select parameters according to the indicator, monitoring frequency and acceptable false-alert rate.
14.7 Spatial intelligence
Implement spatial relationships using PostGIS and appropriate geospatial algorithms.
Include:
	•	Spatial intersection.
	•	Proximity analysis.
	•	Buffer analysis.
	•	Raster-vector overlays.
	•	Terrain connectivity.
	•	Spatial clustering.
	•	Local spatial autocorrelation.
	•	Hotspot detection.
Evaluate Local Moran’s I and Getis-Ord Gi* for identifying spatially concentrated anomalies.
Use DBSCAN or HDBSCAN to group spatially related observations.
A cluster must retain its original measurements and spatial boundaries.
14.8 Spatiotemporal graph modelling
Build a mine-specific spatial graph.
Nodes:
	•	Open pits.
	•	Shafts.
	•	Tailings facilities.
	•	Water bodies.
	•	Waste dumps.
	•	Monitoring zones.
	•	Infrastructure.
Edges:
	•	Hydrological connectivity.
	•	Spatial proximity.
	•	Terrain-derived flow connectivity.
	•	Operational relationships.
For each node, maintain a temporal feature vector.
Use graph-based propagation to determine which observations may be relevant to neighbouring assets.
This provides the foundation for future Graph Neural Network models.
Do not implement a Graph Neural Network merely for marketing. Require validated training data, meaningful graph structure and measurable improvement over simpler models.
14.9 Predictive modelling
Use a staged modelling strategy.
Stage 1:
	•	Robust regression.
	•	Gradient boosting.
	•	LightGBM.
	•	XGBoost.
Stage 2:
	•	Temporal models.
	•	Bayesian hierarchical models.
	•	Survival analysis where valid event histories exist.
Stage 3:
	•	Temporal convolutional networks.
	•	LSTM or Transformer-based models where sufficient training data exists.
	•	Graph Neural Networks for validated spatial-temporal relationships.
Prediction targets must be explicit.
Examples:
	•	Probability of a vegetation disturbance persisting.
	•	Expected surface-water expansion.
	•	Likelihood of an observed anomaly continuing.
	•	Expected time until a monitoring threshold is reached, where suitable labelled histories exist.
Do not advertise these as precise predictions of mine collapse.
 
⸻
 
15. THE SIMORA RISK INTELLIGENCE MODEL
Every hazard must be evaluated independently before contributing to the mine-wide management overview.
15.1 Evidence dimensions
Each hazard assessment must evaluate:
	0.	Magnitude of the observation.
	0.	Historical deviation.
	0.	Persistence.
	0.	Rate of change.
	0.	Spatial extent.
	0.	Proximity to relevant assets.
	0.	Sensor agreement.
	0.	Measurement quality.
	0.	Historical site susceptibility.
	0.	Ground-verified information.
15.2 Separate outputs
Every assessment must return:
	•	Hazard classification.
	•	Evidence strength.
	•	Data confidence.
	•	Observation freshness.
	•	Trend direction.
	•	Affected area.
	•	Required inspection.
	•	Escalation status.
Risk severity and evidence confidence must never be merged into one number.
15.3 Risk state machine
Implement the following states:
	•	NORMAL.
	•	WATCH.
	•	ELEVATED.
	•	CRITICAL.
	•	INSUFFICIENT_DATA.
	•	UNDER_REVIEW.
	•	RESOLVED.
State transitions must be controlled by hazard-specific rules.
For example:
NORMAL → WATCH → ELEVATED → CRITICAL.
However, an assessment must not automatically jump to CRITICAL merely because multiple spectral indices have changed.
Critical escalation must follow approved rules, validated evidence and human governance.
15.4 Hysteresis and alert stability
Prevent alerts from repeatedly appearing and disappearing due to measurement noise.
Use:
	•	Entry thresholds.
	•	Exit thresholds.
	•	Minimum persistence requirements.
	•	Evidence quality requirements.
	•	Manual acknowledgement.
	•	Escalation timers.
This creates a stable operational alert system.
 
⸻
 
16. LEVEL 3 — INDIVIDUAL INTELLIGENCE DETAIL EXPERIENCE
Every primary measurement must open into its own dedicated analytical experience.
For example, selecting Surface Water should not simply open a generic GIS map.
It should open a complete analytical view for that specific measurement.
16.1 Detail layout
Header
	•	Measurement name.
	•	Mine and monitoring zone.
	•	Current classification.
	•	Current observation.
	•	Data freshness.
Historical timeline
Display a chronological graph with:
	•	Individual observations.
	•	Historical baseline.
	•	Seasonal range.
	•	Anomaly points.
	•	Missing-data periods.
	•	Forecasts, if validated and available.
Calendar
Use a calendar-based historical explorer.
Each date must distinguish:
	•	Actual satellite observation.
	•	Processed observation.
	•	Model-estimated value.
	•	Forecast.
	•	Missing observation.
	•	Manual field measurement.
Never make forecast dates look like confirmed observations.
Selecting a date opens the underlying evidence.
Analytical summary
Explain:
	•	What changed.
	•	Where it changed.
	•	How much it changed.
	•	How it compares with the historical baseline.
	•	Whether the change is persistent.
	•	Which other indicators support it.
	•	What remains uncertain.
Spatial evidence
Show the relevant monitoring zone and associated raster or vector layers.
Recommended actions
Display predefined, hazard-specific inspection or investigation actions.
Recommendations must be distinguishable from mandatory instructions issued by qualified personnel.
 
⸻
 
17. ASK SIMORA — CONTEXTUAL INTELLIGENCE
The AI assistant must be available from the main interface and individual analytical views.
It must have two interaction modes.
17.1 Global Ask SIMORA
Accessible from the floating assistant control.
Questions:
	•	Which mining zones require attention today?
	•	What changed across my mines this week?
	•	Which alerts remain unresolved?
	•	Compare this month’s water conditions with last month.
	•	Generate a morning safety briefing.
17.2 Contextual Ask SIMORA
When a user opens a specific indicator, zone, chart or date, the assistant inherits that context.
Example:
User opens:
Water → Eastern Pit → 3 December.
The assistant receives:
	•	Mine ID.
	•	Zone ID.
	•	Indicator ID.
	•	Selected observation date.
	•	Relevant historical observations.
	•	Supporting evidence.
	•	Confidence.
	•	Available spatial records.
The user can then ask:
	•	Why did the water extent increase?
	•	Compare this with the previous rainy season.
	•	What other changes occurred nearby?
	•	Prepare an inspection summary.
	•	Draft a report for management.
The assistant must query SIMORA’s structured evidence through controlled tools.
It must not fabricate missing observations.
17.3 Document workspace
Support:
	•	PDF upload.
	•	Report summarisation.
	•	Inspection document analysis.
	•	Evidence comparison.
	•	Document drafting.
	•	PDF generation.
	•	Report history.
AI-generated reports must identify their evidence sources and require human approval before being treated as official documents.
 
⸻
 
18. DATA ARCHITECTURE AND API CONTRACT
All intelligence domains must use one consistent backend taxonomy.
18.1 Primary entities
Create the following core entities:
	•	Organisation.
	•	User.
	•	Mine.
	•	Mining licence.
	•	Monitoring zone.
	•	Mine asset.
	•	Sensor.
	•	Satellite observation.
	•	Processing job.
	•	Analytical measurement.
	•	Historical baseline.
	•	Anomaly.
	•	Hazard assessment.
	•	Intelligence alert.
	•	Inspection.
	•	Corrective action.
	•	Instrument measurement.
	•	Environmental sample.
	•	Report.
	•	TARP configuration.
	•	AI conversation.
18.2 Category identifiers
Use stable machine-readable identifiers.
￼
Subcategories must have their own identifiers.
Do not hardcode category names throughout frontend components.
18.3 Intelligence API
Implement endpoints following this structure:
GET /api/v1/mines/{mine_id}/overview
GET /api/v1/mines/{mine_id}/intelligence
GET /api/v1/mines/{mine_id}/intelligence/{domain}
GET /api/v1/mines/{mine_id}/zones/{zone_id}/intelligence
GET /api/v1/mines/{mine_id}/measurements
GET /api/v1/mines/{mine_id}/measurements/{measurement_id}/timeseries
GET /api/v1/mines/{mine_id}/observations
GET /api/v1/mines/{mine_id}/alerts
GET /api/v1/mines/{mine_id}/alerts/{alert_id}
GET /api/v1/mines/{mine_id}/history
GET /api/v1/mines/{mine_id}/calendar
GET /api/v1/mines/{mine_id}/reports
POST /api/v1/mines/{mine_id}/inspections
POST /api/v1/mines/{mine_id}/alerts/{alert_id}/acknowledge
POST /api/v1/mines/{mine_id}/actions
POST /api/v1/assistant/query
All endpoints must enforce organisation-level and mine-level authorisation.
18.4 Standard intelligence response
{
  "mine_id": "mine_001",
  "domain": "hydrology",
  "subcategory": "surface_water",
  "status": "elevated",
  "confidence": {
    "level": "medium",
    "reason": "Limited valid observations"
  },
  "current_observation": {
    "value": 12.4,
    "unit": "hectares",
    "observation_date": "2026-12-03"
  },
  "historical_comparison": {
    "baseline": 9.1,
    "change": 3.3,
    "change_percentage": 36.26
  },
  "trend": "increasing",
  "evidence_ids": [
    "evidence_001",
    "evidence_002"
  ],
  "data_quality": {
    "valid": true,
    "coverage": 0.94
  },
  "last_processed_at": "2026-12-04T08:30:00Z"
}
Illustrative data only.
Use typed schemas and validation in FastAPI. All numerical fields must preserve their units, dates, measurement semantics and source references.
 
⸻
 
19. WIDGET SYSTEM
SIMORA must have a reusable intelligence-widget framework.
Every widget must declare:
	•	Widget ID.
	•	Domain.
	•	Subcategory.
	•	Title.
	•	Primary metric.
	•	Measurement unit.
	•	Current value.
	•	Historical comparison.
	•	Trend.
	•	Severity.
	•	Confidence.
	•	Freshness.
	•	Supporting evidence.
	•	Detail destination.
19.1 Widget sizes
Support three sizes:
Compact
A small summary containing the primary measurement and trend.
Standard
A measurement, historical comparison and small chart.
Expanded
A detailed analytical card with multiple indicators, evidence and actions.
19.2 Widget prioritisation
Use a dynamic ranking model.
PriorityScore = f(Severity, Confidence, Freshness, Persistence, OperationalRelevance, Actionability)
The system must prioritise meaningful alerts over ordinary measurements.
A stale observation must not outrank a fresh critical observation simply because its numerical anomaly was larger.
19.3 Personalisation
Managers may:
	•	Reorder non-critical widgets.
	•	Hide optional widgets.
	•	Expand frequently used categories.
	•	Save preferred monitoring views.
Administrators may configure default views for different roles.
Mandatory safety and critical alerts remain visible.
 
⸻
 
20. USER ROLE INTELLIGENCE
Different roles need different information density.
Mine Manager
Prioritise:
	•	Mine-wide status.
	•	Critical alerts.
	•	Operational exposure.
	•	Environmental performance.
	•	Management reports.
EHS Officer
Prioritise:
	•	Safety observations.
	•	Water monitoring.
	•	Environmental indicators.
	•	Inspections.
	•	Corrective actions.
	•	Compliance records.
Geotechnical Engineer
Prioritise:
	•	InSAR.
	•	Surface deformation.
	•	Terrain.
	•	Slope monitoring.
	•	Measurement quality.
	•	Historical displacement.
Environmental Officer
Prioritise:
	•	Vegetation.
	•	Water.
	•	Land disturbance.
	•	Rehabilitation.
	•	Sampling.
	•	Environmental reporting.
Government / Authorised Inspector
Prioritise only explicitly authorised information:
	•	Verified licence boundaries.
	•	Monitoring coverage.
	•	Relevant alerts.
	•	Environmental observations.
	•	Inspection records.
	•	Compliance evidence.
Never expose private organisational data to government users without the appropriate legal authority and access permission.
 
⸻
 
21. DATA QUALITY AND INTELLIGENCE GOVERNANCE
Every intelligence record must be able to communicate its reliability.
Define freshness separately from confidence.
Freshness states:
	•	CURRENT.
	•	RECENT.
	•	AGING.
	•	STALE.
	•	NO_RECENT_OBSERVATION.
Confidence states:
	•	HIGH.
	•	MEDIUM.
	•	LOW.
	•	INSUFFICIENT.
These labels must be driven by category-specific rules.
For example, an InSAR observation, a rainfall observation and a vegetation observation have different expected sampling intervals.
Do not impose one universal freshness threshold.
Maintain a visible distinction between:
	•	Direct measurements.
	•	Satellite-derived estimates.
	•	Statistical anomalies.
	•	Model predictions.
	•	Human-verified findings.
	•	AI-generated explanations.
 
⸻
 
22. FRONTEND IMPLEMENTATION REQUIREMENTS
Use React with the existing application stack.
Recommended components:
	•	MineOverview
	•	MineStatusHero
	•	CriticalAlertPanel
	•	IntelligenceFeed
	•	IntelligenceWidget
	•	IntelligenceCategory
	•	MeasurementDetail
	•	HistoricalTimeline
	•	ObservationCalendar
	•	EvidencePanel
	•	SpatialEvidenceMap
	•	RiskAssessmentCard
	•	ConfidenceIndicator
	•	AskSimora
	•	InspectionActionPanel
	•	DocumentWorkspace
Use MapLibre GL JS for the spatial experience.
Use a charting library such as Apache ECharts for time-series and analytical visualisations.
Use TiTiler for raster tile delivery.
Use a consistent design system across all categories.
22.1 Design requirements
	•	Minimal visual clutter.
	•	Strong typographic hierarchy.
	•	Large, readable primary measurements.
	•	Restrained use of colour.
	•	Neutral surfaces and clear separators.
	•	Earth-and-space visual identity.
	•	Deep navy, graphite and restrained celestial accents.
	•	No repetitive AI-generated headers.
	•	No unnecessary navigation bars.
	•	No nested tab systems.
	•	Safe viewport spacing.
	•	Proper iPhone and desktop responsiveness.
Risk colours must have consistent meanings throughout the product and must never be the only way to communicate severity.
22.2 Earth and space visual identity
The visual language should draw inspiration from:
	•	Satellite observation.
	•	Orbital imagery.
	•	Earth at night.
	•	Atmospheric gradients.
	•	Topographic contours.
	•	Geological surfaces.
	•	Deep-space backgrounds.
The interface must remain a professional mining intelligence application, not a science-fiction dashboard.
Use the visual identity primarily in the primary mine overview, map surfaces and selected analytical visualisations.
 
⸻
 
23. SUBSCRIPTION AND INTELLIGENCE ENTITLEMENTS
The product must support two commercial plans:
	•	Small-scale mining plan.
	•	Enterprise mining plan.
Both plans support monthly and annual billing.
The subscription architecture must control capabilities rather than merely hide arbitrary interface elements.
Potential entitlement dimensions:
￼
Actual quotas, retention and prices must be configurable through the billing backend.
Do not hardcode subscription limits in the frontend.
Do not imply that an Enterprise subscription guarantees faster satellite acquisition or access to unavailable observations.
 
⸻
 
24. PERFORMANCE REQUIREMENTS
The dashboard must never wait for a complete geospatial analysis before rendering.
Use:
	•	Precomputed overview records.
	•	Cached historical measurements.
	•	Incremental intelligence updates.
	•	Asynchronous processing.
	•	Background report generation.
	•	Raster tile streaming.
	•	Paginated evidence retrieval.
	•	Selective chart loading.
Target:
	•	Main dashboard initial API response: under 500 ms under normal production conditions.
	•	Cached overview rendering: under 1.5 seconds under normal network conditions.
	•	Individual intelligence detail: under 2 seconds when cached.
	•	Expensive historical analysis: asynchronous with visible progress.
	•	InSAR: background processing only.
These are engineering targets, not guaranteed satellite processing times.
 
⸻
 
25. ACCEPTANCE CRITERIA
The document is implemented successfully when:
	0.	All nine intelligence domains exist in the backend taxonomy.
	0.	Every domain has defined subcategories.
	0.	Each subcategory has appropriate measurements and source metadata.
	0.	The main dashboard prioritises operational importance.
	0.	Critical alerts override ordinary widget ordering.
	0.	Every measurement can open its own analytical detail.
	0.	Every detail view supports historical comparisons.
	0.	Actual observations are distinguishable from forecasts and estimates.
	0.	The calendar supports historical observation exploration.
	0.	The assistant inherits the selected analytical context.
	0.	All risk assessments include evidence and confidence.
	0.	Different user roles receive appropriate information.
	0.	All widgets use a standard data contract.
	0.	Mine-level permissions are enforced.
	0.	The frontend never fabricates measurements when data is unavailable.
	0.	Historical records preserve processing provenance.
	0.	The application works without requiring users to understand GIS terminology.
	0.	All nine categories are represented in the architecture, even if some advanced capabilities are not yet enabled for the hackathon pilot.
 
⸻
 
26. FINAL ENGINEERING DIRECTIVE
SIMORA must be built as an integrated mining intelligence experience rather than a collection of disconnected GIS tools.
The interface must follow a progressive disclosure model:
Mine Overview → Operational Intelligence → Category Intelligence → Individual Measurements → Historical Evidence → Contextual AI.
The nine intelligence domains form the product’s permanent taxonomy.
The underlying processing engine must calculate measurements and anomalies using the appropriate mathematical techniques for each domain.
The risk engine must evaluate evidence independently and combine relevant observations through transparent, hazard-specific models.
The AI assistant must retrieve and explain verified information, not invent it.
The frontend must communicate the most important information first, while allowing technical users to investigate the underlying analytical evidence.
The application must remain minimal, but the intelligence behind it must be sophisticated.
Do not turn the dashboard into a traditional GIS control panel.
Do not expose every algorithm as a widget.
Do not create nine separate application experiences.
Build one continuous, coherent mining intelligence experience.
SIMORA — See the risk before it becomes a disaster.
