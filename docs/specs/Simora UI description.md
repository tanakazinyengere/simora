Simora UI description.md

The artifact was built from this basic description and refined and properly fine-tuned to the code artifact sent through for the demo.

SIMORA — WEATHER-INSPIRED EXPERIENCE ARCHITECTURE

Complete UI/UX Structural Correction & Implementation Directive

Product: SIMORA — Satellite Intelligence for Mining Operations, Risks, and Analytics
Authority: This document overrides conflicting navigation, screen hierarchy, application-shell, dashboard-layout and interaction-structure instructions in the previous UI and UX specifications.

⸻

1. THE FUNDAMENTAL DESIGN DECISION

SIMORA must adopt the interaction philosophy of Apple Weather.

Apple Weather is not simply an application with attractive gradients, rounded panels and a vertical dashboard. Its strength is how it organises a large amount of information without making the user feel that they are operating complicated software.

It presents the most important information first. It establishes context. It allows the user to scroll naturally through related information. Individual information categories open into deeper, focused experiences. The user does not need to navigate through a collection of permanent departmental destinations to understand what is happening.

SIMORA must follow this same philosophy.

The application must feel like one intelligent, continuously connected mining intelligence environment.

It must not feel like:

	•	A conventional enterprise SaaS dashboard.
	•	An administration panel.
	•	A collection of independent modules.
	•	A collection of cards representing every database table.
	•	A generic AI-generated analytics application.
	•	A GIS application with unrelated controls scattered around the screen.
	•	A mobile application that has compressed a desktop sidebar into a bottom navigation bar.

The goal is not to make SIMORA less capable.

The goal is to make its complexity progressively accessible.

A mine operator should be able to understand the condition of their operation from the opening screen without having to understand SIMORA’s internal modules.

A geotechnical officer should be able to investigate a particular ground movement indicator without navigating through unrelated application sections.

An environmental officer should be able to inspect environmental changes and their supporting evidence within the same coherent experience.

The interface must reveal complexity when it becomes relevant, not display all available complexity simultaneously.

2. ABSOLUTE NAVIGATION RULE

There is no five-item bottom navigation.

Remove the conventional five-destination bottom navigation proposed in earlier specifications.

Do not replace it with another five-item navigation arrangement.

Do not introduce a permanent row of destinations such as:

	•	Home
	•	Map
	•	Alerts
	•	Reports
	•	Profile

Do not create a similar arrangement with different labels.

Do not create a permanent navigation destination for every major SIMORA capability.

SIMORA’s capabilities are not necessarily separate destinations. They are connected forms of intelligence and operational activity.

The primary experience is the Mine Overview.

Everything else should be accessible through meaningful context, focused exploration, or a small number of global utilities.

The application-level structure

The mobile application should have the following conceptual structure:

	1.	Mine Overview: The primary experience and default landing screen.
	2.	Contextual Detail: Focused pages opened by interacting with information on the overview.
	3.	Spatial Exploration: A dedicated full-screen mapping experience.
	4.	Ask SIMORA: A globally accessible intelligence assistant.
	5.	Account and Organisation: A secondary account/settings destination.

These are not five bottom-navigation buttons.

They are five parts of one application architecture.

The Mine Overview is the primary destination. Contextual details are reached from the information that introduces them. Spatial exploration is reached from map previews and spatial references. Ask SIMORA is available through one discreet, consistently positioned affordance. Account and organisation management remain secondary.

3. THE MINE OVERVIEW — SIMORA’S EQUIVALENT OF APPLE WEATHER

The Mine Overview is the most important screen in the entire application.

It must receive significantly more design attention than any other screen.

When a user opens SIMORA, the application should immediately establish:

	•	Which mine they are viewing.
	•	The overall state of available intelligence.
	•	The most important current observation or change.
	•	Whether any indicators require attention.
	•	What has changed recently.
	•	Where the user can explore further.

The screen must not begin with a greeting, an oversized application logo, a collection of shortcuts or a grid of KPI cards.

It should establish the mine context and then present the intelligence.

3.1 The opening viewport

The first viewport must be deliberately composed.

Its hierarchy should be:

A. Compact contextual header

Show the current mine identity and an understated mine-switching control.

The header must not consume excessive vertical space.

The mine identity should be recognisable without repeating the SIMORA logo and product name.

Include only genuinely useful global utilities, such as a discreet account affordance and the Ask SIMORA entry point where appropriate.

Do not fill the header with unrelated icons.

B. Dominant intelligence summary

The primary visual focus should be the current intelligence state of the selected mine.

This is not an arbitrary health score.

It should communicate what SIMORA currently knows, what is changing, and whether there are indicators requiring investigation.

The presentation must distinguish between:

	•	Normal or expected observations.
	•	Changes from established baselines.
	•	Anomalies requiring investigation.
	•	Potential hazard indicators.
	•	Confirmed operational incidents, where supplied by an authorised source.

Never collapse these different states into one unexplained green, yellow or red score.

If a summary assessment is calculated, show its meaning, time context and confidence or evidence limitations.

If there is insufficient information, communicate that clearly rather than manufacturing a reassuring status.

C. Most important current development

Where a meaningful development exists, give it prominence.

For example:

	•	A notable change in a monitored area.
	•	A rainfall-related environmental indicator.
	•	A newly detected surface movement anomaly.
	•	A monitoring data gap.
	•	An unresolved observation requiring review.

The information should be concise, understandable and connected to its evidence.

Do not create an alert simply to fill visual space.

D. Begin the scrollable intelligence experience

Below the opening viewport, the user should naturally encounter the mine’s other important intelligence categories.

The user should understand that the screen continues.

Do not force all information into the initial viewport.

3.2 The vertical information experience

The Mine Overview should use a continuous, carefully composed vertical scrolling structure.

Its sections should feel like parts of one experience, not independent dashboard widgets.

Potential sections include:

	1.	Current mine intelligence.
	2.	Significant changes.
	3.	Environmental conditions.
	4.	Ground and terrain observations.
	5.	Rainfall and water-related indicators.
	6.	Monitoring coverage and data freshness.
	7.	Recent observations and investigations.
	8.	Spatial intelligence preview.
	9.	Historical trends and monitoring summaries.

These are information categories, not mandatory cards.

Their order must be determined by relevance, availability, operational significance and the user’s permissions.

For example, a significant new ground movement indicator should take precedence over a routine environmental summary.

If no meaningful rainfall data is available, do not render a fake rainfall section.

If the mine has no active investigations, do not create an empty dashboard card advertising that fact.

Use appropriate empty-state communication only where the absence of information itself matters.

3.3 How sections should look

Apple Weather does not make every piece of information compete for attention.

SIMORA must adopt the same discipline.

Use a mixture of:

	•	Large, visually dominant information where significance warrants it.
	•	Compact inline summaries.
	•	Carefully spaced section headings.
	•	Horizontal data presentations where appropriate.
	•	Charts that communicate a specific trend.
	•	Small contextual map previews.
	•	Focused visualisations.

Do not put every section inside an identical rounded rectangle.

Do not make every heading the same size.

Do not make every metric a separate card.

Do not turn every section into a grid.

Do not add an icon to every label.

Do not use a card simply because a component library makes cards easy to create.

The visual treatment must communicate information hierarchy.

Some information deserves a large presentation. Some information should be a single line. Some information should be represented visually. Some information should only appear after the user opens a detail page.

The absence of a card is a valid design decision.

4. CONTEXTUAL DETAIL PAGES

This is the second most important part of the architecture.

Every meaningful intelligence section on the Mine Overview should lead to a focused contextual experience.

For example:

	•	Selecting a rainfall summary opens rainfall intelligence.
	•	Selecting a ground movement indicator opens its monitoring detail.
	•	Selecting an environmental change opens the relevant environmental analysis.
	•	Selecting a significant observation opens its evidence and investigation context.
	•	Selecting a monitoring coverage summary opens monitoring coverage and data-quality information.

The user must never be sent to a generic module homepage when they select a specific observation.

The destination should preserve the exact context from which the user entered.

4.1 The contextual detail template

Every detail experience should follow a consistent underlying hierarchy, adapted to the information being presented.

1. Contextual identity

Clearly identify the selected subject, mine, monitored area and relevant time period.

2. Dominant finding

Present the most important measurement, observation or finding.

3. Interpretation

Explain what the information means in plain language.

4. Historical context

Show how the observation compares with previous measurements, established baselines or relevant historical conditions.

5. Visual evidence

Present the appropriate chart, satellite imagery, spatial reference, timeline or other supporting evidence.

6. Data quality and limitations

Make the source, observation date, processing date, coverage, uncertainty and limitations accessible.

7. Related intelligence

Show connected observations, monitoring events, investigations or relevant reports.

8. Relevant actions

Provide only actions that make sense for this specific context.

Examples include:

	•	Open spatial evidence.
	•	Compare historical observations.
	•	Create or update an investigation.
	•	Add an authorised review.
	•	Generate a report.
	•	Ask SIMORA about this observation.

Do not blindly force all eight elements into every detail page.

The template defines the information hierarchy, not a mandatory eight-card layout.

A rainfall detail page should look and behave appropriately for rainfall intelligence. A ground movement detail page should be designed around movement measurements, spatial evidence and historical comparison.

5. THE MAP IS AN EXPERIENCE, NOT A NAVIGATION BUTTON

SIMORA is a spatial intelligence platform. Its mapping experience is essential.

However, the map must not become an excuse to introduce a permanent Map destination in a five-item bottom navigation bar.

The map should be accessible from relevant spatial information and through a discreet Explore affordance.

When opened, it should become a dedicated, immersive spatial exploration environment.

5.1 Spatial exploration behaviour

The map experience should provide:

	•	Mine boundary and authorised area context.
	•	Relevant satellite imagery.
	•	Monitoring zones.
	•	Spatial observations.
	•	Ground movement indicators where supported.
	•	Environmental indicators.
	•	Relevant historical comparisons.
	•	Layer controls.
	•	Time selection.
	•	Feature selection and contextual detail.

The map should not display every available layer simultaneously.

Layer visibility must be controlled by relevance, permissions, data availability and user selection.

The map must have a clear visual hierarchy.

Do not cover the map with permanent rows of floating cards, oversized toolbars or unnecessary controls.

Use progressive disclosure for advanced GIS controls.

5.2 Map and intelligence must remain connected

Selecting an observation on the map should open its contextual detail.

Opening spatial evidence from a detail page should preserve the selected observation.

Returning from the map should restore the previous detail context.

The user should never feel that the map is an unrelated application embedded inside SIMORA.

6. MINE SWITCHING — NOT NAVIGATION

Mine selection is a contextual operation.

It must not occupy a permanent bottom-navigation destination.

The currently selected mine should be visible in the Mine Overview header.

Selecting it should reveal an elegant mine switcher.

The switcher should show the mines the authenticated user is authorised to access.

Each mine entry may communicate:

	•	Mine name.
	•	Location.
	•	Relevant operational context.
	•	Significant unresolved intelligence, if appropriate.

Selecting another mine should transition the user into that mine’s Mine Overview.

All mine-specific data must update together.

Never show observations, reports, maps or intelligence from the previously selected mine after the switch has completed.

The selected mine is a global application context and must be preserved as the user moves between relevant experiences.

7. ASK SIMORA — A GLOBAL INTELLIGENCE COMPANION

Ask SIMORA must be available throughout the application without becoming a permanent navigation destination.

Use one consistent, discreet entry point.

It should be accessible from:

	•	Mine Overview.
	•	Contextual detail pages.
	•	Spatial exploration.
	•	Relevant document and investigation experiences.

When opened from a particular context, Ask SIMORA should automatically understand that context.

For example:

Opening Ask SIMORA from a rainfall detail page should provide the selected mine, rainfall observations, relevant date range and available supporting evidence as context.

Opening it from a ground movement observation should provide the selected observation and its authorised supporting data.

The assistant must not pretend to have access to information that is unavailable or outside the user’s permissions.

It must distinguish between measured facts, derived interpretations, uncertain findings and recommendations.

Do not build a giant chatbot dashboard.

Do not make Ask SIMORA dominate every screen.

It is an intelligence capability integrated into the product, not a separate product competing with the Mine Overview.

8. OPERATIONAL WORKFLOWS MUST BE CONTEXTUAL

SIMORA includes substantial operational functionality.

It may support:

	•	Investigations.
	•	Alerts and reviews.
	•	Reports.
	•	Documents.
	•	Monitoring.
	•	Observations.
	•	Organisation management.
	•	Subscription management.

These capabilities must remain fully functional.

However, they do not automatically deserve permanent navigation destinations.

Their entry points should emerge naturally from the relevant context.

Examples:

A significant observation can lead to an investigation.

An investigation can lead to supporting documents, related observations and a report.

A monitoring detail can lead to its historical data and monitoring configuration, where authorised.

A report can be generated from a selected mine, time period and relevant intelligence.

An alert can open the exact observation or event that generated it.

The interface should preserve relationships between these objects.

Do not make the user search through an unrelated module just to act on something they have already found.

8.1 A necessary distinction

Contextual access does not mean hiding essential operational workflows.

Users with relevant permissions must still be able to find and manage their work.

Provide a coherent way to access broader operational records through search, relevant overviews and contextual collections.

Do not solve this by creating a permanent navigation destination for every department.

9. SEARCH, NOTIFICATIONS AND ACCOUNT

These are global utilities, not primary destinations.

Search

Search should help users find mines, monitored areas, observations, investigations, reports and documents they are authorised to access.

Results should preserve object identity and open the correct contextual detail.

Notifications

Notifications should be relevant, prioritised and connected to their underlying events.

Selecting a notification should open the actual observation, review or workflow that generated it.

Do not create a separate notification dashboard full of meaningless activity entries.

Account and organisation

Profile, organisation settings, membership, permissions, subscriptions and administrative functions should be accessible through a secondary account area.

These functions should not compete visually with operational intelligence.

Administrative functionality must remain permission-aware.

10. DESKTOP MUST FOLLOW THE SAME PHILOSOPHY

Do not interpret the mobile architecture as an instruction to create a traditional enterprise desktop dashboard.

Desktop is not a separate product.

The same information hierarchy and contextual navigation must remain intact.

Use additional screen space to improve the presentation of relevant intelligence, not to introduce more permanent navigation.

The Mine Overview should remain the primary experience.

On larger screens:

	•	Allow visualisations to use appropriate available width.
	•	Present related information side by side only when this genuinely improves comprehension.
	•	Give maps sufficient space.
	•	Allow contextual detail to use a wider evidence layout.
	•	Preserve the same mine context and interaction model.
	•	Avoid redundant sidebars, duplicated headers and excessive permanent toolbars.

A desktop layout may use a restrained contextual rail where it genuinely improves spatial work. It must not become a permanent list of every SIMORA module.

The same task should feel recognisably like the same product on mobile and desktop.

11. INTERACTION AND TRANSITION LANGUAGE

SIMORA should feel calm, responsive and coherent.

Interactions should communicate continuity.

Required principles:

	•	Opening a detail page must feel like moving deeper into the selected information.
	•	Returning must restore the previous scroll position and relevant context.
	•	Opening the map from an observation must preserve that observation.
	•	Switching mines must update the entire mine context.
	•	Opening Ask SIMORA must retain the context from the originating screen.
	•	Loading must preserve the structure of the page rather than abruptly rearranging it.
	•	Empty states must explain why information is unavailable.
	•	Errors must be understandable and recoverable.
	•	Destructive actions must require appropriate confirmation.
	•	Consequential operational actions must require explicit user authorisation.

Use motion sparingly and purposefully.

No decorative animation for its own sake.

No excessive bouncing, scaling, floating or parallax.

Transitions should help users understand where they are going and where they came from.

12. STRICT ZERO-CLUTTER LAWS

These are implementation constraints, not optional aesthetic suggestions.

	1.	No five-item bottom navigation.
	2.	No permanent navigation destination for every SIMORA module.
	3.	No dashboard made primarily of identical cards.
	4.	No 2x2 grid of KPI cards as the default opening screen.
	5.	No row of shortcut buttons under the page heading.
	6.	No repeated SIMORA branding in every screen header.
	7.	No oversized greetings or generic welcome messages.
	8.	No decorative section icons unless they communicate useful meaning.
	9.	No duplicated information across the same viewport.
	10.	No unnecessary labels explaining obvious controls.
	11.	No nested tabs used to compensate for poor information architecture.
	12.	No floating controls covering important information.
	13.	No excessive borders, dividers, shadows or glass effects.
	14.	No excessive gradients or glowing AI-themed decoration.
	15.	No arbitrary charts that do not answer a meaningful question.
	16.	No meaningless percentages or invented intelligence scores.
	17.	No empty dashboard modules displayed merely because they exist in the database.
	18.	No permanently visible advanced controls when they are not relevant.
	19.	No separate mini-dashboard for every operational category.
	20.	No desktop sidebar that simply lists all application modules.
	21.	No duplicated navigation mechanisms competing with one another.
	22.	No scrolling containers nested inside other scrolling containers without a compelling, tested reason.
	23.	No content hidden beneath fixed bottom controls or device safe areas.
	24.	No controls positioned too close together for reliable touch interaction.
	25.	No forced information density simply because a professional application is expected to look complicated.

If a component does not improve understanding, navigation, decision-making or task completion, question why it exists.

13. INTELLIGENCE PRESENTATION AND TRUST

Apple Weather is an interaction reference, not permission to oversimplify scientific information.

SIMORA must retain the distinction between:

	•	Raw source observation.
	•	Processed measurement.
	•	Derived indicator.
	•	Detected change.
	•	Anomaly.
	•	Potential hazard indicator.
	•	Human-reviewed assessment.
	•	Confirmed incident.

Never visually present an anomaly as a confirmed hazard.

Every important finding must have accessible provenance.

Where relevant, communicate:

	•	Data source.
	•	Observation date.
	•	Processing date.
	•	Spatial coverage.
	•	Baseline or comparison period.
	•	Confidence and uncertainty.
	•	Known limitations.
	•	Whether human review has occurred.

Do not hide uncertainty behind attractive visual design.

Do not use reassuring colours to imply that a mine is safe.

The interface must communicate the available evidence honestly.

14. IMPLEMENTATION DIRECTIVE FOR CLAUDE CODE

Do not simply add these principles to the existing application while preserving its current structure.

First inspect the actual implementation.

Identify:

	•	Existing application shell.
	•	Current routing structure.
	•	Bottom navigation.
	•	Sidebar and top navigation.
	•	Dashboard composition.
	•	Existing cards and metric grids.
	•	Mine switching implementation.
	•	Map entry points.
	•	Ask SIMORA entry points.
	•	Detail-page patterns.
	•	Responsive behaviour.
	•	Safe-area handling.
	•	Duplicate navigation and repeated controls.

Then produce a concise internal implementation plan and execute the structural correction.

Required implementation sequence

Phase 1 — Remove the incorrect architecture

Remove the five-item bottom navigation and any duplicated or competing navigation.

Remove the conventional dashboard shortcuts and generic KPI grid as the default opening experience.

Do not remove working business logic, API integrations, permissions or operational capabilities simply because their current presentation is being redesigned.

Phase 2 — Rebuild Mine Overview

Implement the Mine Overview as the primary screen.

Build its opening viewport and continuous intelligence hierarchy.

Ensure the content order responds to available, relevant intelligence.

Phase 3 — Implement contextual details

Create reusable detail-page architecture.

Connect each overview section to its appropriate contextual detail.

Ensure every detail page preserves its source context and supports a natural return.

Phase 4 — Rebuild spatial exploration entry and experience

Connect contextual map previews and spatial references to the full-screen mapping environment.

Preserve selected mine, observation and time context.

Phase 5 — Integrate Ask SIMORA

Provide one consistent global entry point.

Pass the originating context into the assistant securely and accurately.

Phase 6 — Organise operational workflows

Connect investigations, reports, documents, monitoring and reviews to the relevant intelligence.

Retain broader record access without turning the application into a module directory.

Phase 7 — Adapt desktop and responsive behaviour

Apply the same interaction architecture across screen sizes.

Do not simply scale or rearrange the mobile dashboard.

Phase 8 — Test and remove regressions

Verify navigation, context preservation, permissions, loading, empty states, responsive behaviour and viewport safety.

15. NON-NEGOTIABLE ACCEPTANCE TESTS

The redesign is not complete merely because the application looks cleaner.

It must pass these tests.

Test 1 — First impression

Open SIMORA on a mobile device.

The first screen must immediately establish the selected mine and its most important available intelligence.

It must not look like a generic SaaS dashboard.

Test 2 — Navigation

Inspect the entire mobile application.

There must be no five-item bottom navigation and no equivalent arrangement disguised with different labels.

Test 3 — Scroll experience

Scroll through the Mine Overview.

The sections must feel like one coherent intelligence experience, with deliberate hierarchy and appropriate visual variation.

Test 4 — Contextual detail

Open an individual observation.

The detail page must explain that observation rather than send the user to an unrelated module homepage.

Test 5 — Return behaviour

Return to the Mine Overview.

The previous scroll position and selected mine context must be preserved.

Test 6 — Map continuity

Open spatial evidence from a detail page.

The map must preserve the relevant mine and observation context.

Return to the previous detail without losing the user’s place.

Test 7 — Ask SIMORA

Open Ask SIMORA from a specific intelligence detail.

Verify that the assistant receives the correct authorised context rather than starting an unrelated generic conversation.

Test 8 — Operational capability

Verify that investigations, reports, documents, alerts and monitoring remain accessible and functional.

A cleaner interface must not mean lost functionality.

Test 9 — Responsive integrity

Test on a narrow mobile viewport, a large mobile viewport and desktop.

No clipped content, overlapping controls, unsafe bottom spacing or unnecessary nested scrolling.

Test 10 — Visual restraint

Inspect every screen.

If the interface still looks like a generic AI-generated enterprise dashboard with dark backgrounds, rounded cards, glowing accents, repeated icons and excessive controls, the redesign has failed.

16. FINAL DESIGN STANDARD

The intended experience should be understood as follows:

Apple Weather’s clarity.
Google Earth’s spatial awareness.
Professional mining intelligence.
SIMORA’s own operational depth.

Do not copy Apple’s branding, artwork or proprietary assets.

Do not imitate the Weather application superficially.

Study how it handles hierarchy, scrolling, summaries, contextual detail, navigation restraint and progressive disclosure.

SIMORA must develop its own visual identity around those principles.

The user should not have to learn a complicated application structure before they can understand their mine.

They should open SIMORA, understand what is happening, explore the evidence, investigate what matters and act within the relevant context.

The interface should make a complex intelligence platform feel remarkably simple without making the underlying intelligence simplistic.

That is the standard. Implement to that standard, not to the conventions of a generic SaaS dashboard.