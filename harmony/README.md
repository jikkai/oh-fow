# OH FOW · HarmonyOS

Built with ArkTS, ArkUI, and C++ for HarmonyOS 26 phones and tablets. No account is required to browse the map, and the app does not request location permission automatically. When location access is granted, accuracy is visible while viewing the map in the foreground, and exploration cells are written only after recording starts.

[Development & Build](#development) · [Import & Export](#import-and-export) · [WebDAV Backup](#backup)

## Settings

| Section | Options |
| --- | --- |
| General | Language, units, haptic feedback, experiments, appearance |
| Explore | Home screen widgets, bottom bar metric, level progress ring |
| Location & recording | Recording mode, satellite only, Wi-Fi auto-pause, keep screen on during recording |
| Recording alerts | Recording issues, inactivity reminder, background alerts |
| Data management | Databases, archives & backups |
| App information | Data & privacy, about |

## Usage

- **Settings → Language** offers System (default), Simplified Chinese, Traditional Chinese (Taiwan), English, German, Japanese, and Korean. The selection applies to all databases and changes the interface, map labels, and number formatting. An area shown as 1,234.567890 km² in English or Chinese appears as 1.234,567890 km² in German. Display precision and exported GPX coordinates stay the same. Unsupported system languages use Simplified Chinese. Bus lines and stop names retain the text returned by the route service. Permission prompts follow the system language.
- **Settings → Units** lets you switch between metric and imperial measurements without changing your language. The map scale, distance, speed, altitude, area, and progress targets follow this choice across databases. Switching units leaves stored coordinates and exploration progress unchanged.
- **Tablet layout** adapts to the available window. At 600 vp wide and 400 vp high, the dock and route planner float above the map. At 840 vp wide, the controls move to the left and you can browse settings or exploration details beside the map. Narrowing the window keeps your route and stops.
- **Appearance**: Under **Settings → Appearance**, choose **Follow System** (default), **Light**, or **Dark**. The selection is stored locally and shared across all databases. Standard maps switch day and night palettes alongside the UI, while satellite imagery and the chosen fog style stay unchanged. Appearance preview swatches render synthetic streets without reading your current location.
- **Map gestures**: Pan across the map, pinch to zoom, or double-tap to zoom in. Tap the map or swipe up/down on the bottom dock to collapse or expand the toolbar.
- Tap the **location arrow** on the right to follow your position. The map keeps its current zoom unless it is below level 10, in which case it zooms to level 17. Panning or zooming stops following while the blue dot continues to update. Tap the filled arrow again to hide the dot. The dock indicator keeps updating. Outside a recording, the popover shows the latest accuracy for up to 30 seconds.
- Under **Map & fog → Location & follow mode**, **Follow zoom** defaults to **Keep current**. Choose **By speed** to zoom in for walking and out for cycling and driving. A new speed range must last four seconds before the zoom changes.
- **Heading indicator**: The cone and arrow on the blue dot indicate device heading. When the orientation sensor is unavailable, course over ground reported by location services is used while moving. Without reliable heading data, only the position dot is shown. Orientation sensor subscriptions stop when leaving the map.
- Tap the **signal bars** on the right side of the dock to see the estimated position error and satellite readings. The indicator next to **Background** shows background location permission while idle and background task status while recording. Tap the accuracy row to open **Location** and check permissions.
- **Recording control**. Hold the red button in the center of the dock for about 650 ms until the outer ring fills to start or stop recording. Release early to cancel. The button vibrates once on start and slightly longer on stop. Turn this off under **Settings → Haptic feedback → Record button**. The setting is on by default and shared across all databases. A white stop square appears while recording. A short tap shows instructions. Screen reader users can confirm the action using the button’s accessibility controls. Open **Location** to check permissions, stop recording, or handle an interruption. Background location access allows recording with the screen locked. With foreground-only access, leaving the app interrupts recording. You can resume or end the session when you return.
- **Level ring and dock metric**: The ring on the dock displays your current level and level progress beside the active database name and exploration metric. Choose **Area explored** or **Coverage** in **Settings → Bottom bar metric** or in the bottom-left summary. Both controls share the same local preference. Total area uses six decimal places in km² or seven in mi². During recording the dock shows the area gained in m² or ft² above the timer.
- **Settings → Level progress ring** applies to the dock and the Exploration page across all databases. The blue ring shows overall progress through the level. **Level only** hides the yellow ring and dots. **Zoomed** (default) divides each level into equal laps of roughly 1,000–8,000 m². The target increases with your level. The Exploration page shows how much area remains until the next lap.
- **Session dots** sets a target of 100–800 m² per dot based on your level at the start of recording. Ten dots complete a lap. At level 245, for example, each dot represents 400 m² and a Level Detail lap covers 4,000 m². Level changes, switching styles, pausing, and resuming preserve your progress. The last session’s dots remain visible until a new recording starts.
- **Settings → Haptic feedback → Exploration milestones** is off by default. When enabled, you get one light tap per level in **Level only**, per completed gold lap in **Zoomed**, or per completed dot in **Session dots**. Crossing multiple milestones at once produces separate taps. Completing a lap at a level boundary counts once.
- **Live session highlights**: By default, while recording, cells newly revealed in the current session are highlighted in translucent gold; revisiting previously explored areas does not highlight them again. Pausing or resuming an interrupted session preserves these highlights. Highlights are cleared when recording ends while the explored area is kept. Session highlights are stored locally only and are never written to snapshots or WebDAV backups.
- Open **Explore** from the second dock tab or tap **Details** in the bottom-left summary. Use the switch at the top to move between **Explore** and **Location**. Tap the database name to switch databases or **Calendar** to compare WebDAV snapshots.
- The world map at the top of **Explore** shows **Area explored** and **Coverage**. The cell count appears below the database name. Each visited cell counts once in the active database. Level *n* requires 4,000 × *n*² m².
- **Coverage** shows the percentage of the Earth's mappable surface you’ve explored. It uses the same precision as the dock. An empty database shows 0%. Other values display 11 decimal places, or up to 14 for very small areas.
- The dot map opens in world view. Gold dots mark the centers of explored bitmap blocks. Tap **Zoom in** or the map to see your travels up close. Tap again to return to the world view. The local view plots individual cells up to 512 bitmap blocks and 65,536 explored cells. Beyond either limit, it plots block centers. Zooming leaves statistics and extreme coordinates unchanged.
- Tap **View all** to fit all explored areas on the main map. Tap **North**, **South**, **West**, or **East** to jump to the farthest visited cell in that direction. Coordinates use WGS84 and show six decimal places. Both actions stop the map from following your location and leave any active recording running.
- Open **Map & fog** from the dock. Swipe up to expand the panel and keep scrolling for more options. When you scroll back to the top and the list comes to rest, the panel returns to its original height. You can also tap the title to expand or collapse it. Tap **Done** to close it. In short windows, scroll within the available space.
- Tap a thumbnail to change fog color and density. Adjusting path width updates all four previews and the map without changing the explored area.
- Under **Map & fog**, choose a standard map or [hybrid satellite imagery](https://developer.huawei.com/consumer/cn/doc/harmonyos-references/map-common/) with an optional road overlay. Both maps let you toggle live traffic, transit and rail, and road names independently. These choices persist across map types and databases. Live traffic is off by default and uses color to show congestion when enabled.
- Expand **Map & fog** to adjust fog transparency, fade fog during route planning, and highlight unexplored sections or newly visited areas. You can also adjust label size and the accuracy circle, toggle the scale, buildings, boundaries, and satellite roads, or emphasize water and green spaces.
- The standard map uses blue-gray for buildings, lake blue for water, muted green for parks, and gray-purple lines for administrative boundaries. The palette adapts to light and dark mode independently of fog transparency. Zoom in to see buildings or zoom out to see provincial boundaries where map data is available.
- Water enhancement, administrative boundaries, and satellite roads are on by default. Buildings and green space enhancement are off by default.
- In **Map & fog → Road and rail highlights**, you can adjust **Freeways and expressways**, **National roads**, **Provincial roads**, and **Rail** independently. All four enhancements are on by default. Turn one off to restore the original map style for that category. These preferences apply to all databases on this device. Use **Map & fog → Rail** to show or hide rail lines.
- Freeways and expressways appear in orange, national roads in pale gold, and provincial roads in blue-gray. Local streets retain their original colors. Railway tracks have a dark blue outline on the light map and a cyan outline on dark and satellite maps. Subway lines keep their individual colors.

## Recording Alerts and Session Summary

The dock shows when the app is waiting for a fix, the signal is weak, or recording has paused. Tap the signal indicator or an alert to check the latest fix, acceptance rate, and gaps. Once tracking recovers, the dock shows the area gained during this session again.

Open **Settings → Haptic feedback** to adjust **Record button**, **Location**, and **Exploration milestones** independently. Each switch gives one preview tap when you turn it on. Turning it off or reopening the page gives no preview. If several events occur together, their vibrations play in sequence. If you feel no vibration, check your device's haptic feedback settings.

**Location** is on by default. It gives one tap for the first valid fix and two when tracking recovers, including on familiar paths.

Under **Settings → Recording alerts**, recording issues and inactivity reminders are on by default.

- **Recording issues** warns you when the system pauses location updates or more than 15 seconds pass without a valid fix. The app checks every five seconds and allows up to 30 seconds for network or indoor fixes. Wi-Fi auto-pause does not trigger a warning.
- **Inactivity reminder** asks whether to continue after 30 minutes of reliable fixes in the same place. Recording continues if you ignore the prompt. Moving outside the accuracy radius, losing the fix, or pausing resets the timer.
- **Background alerts** is off by default. Enabling it requests notification permission. Recording issues and inactivity share one temporary notification that clears on recovery, on returning to the app, or after about a minute.

After you save a recording, **This exploration** shows the area gained, elapsed time, fix acceptance rate, any gaps, and level progress. The map fits the newly explored cells and highlights them in gold. After panning or zooming, tap the upper-right target to fit them again. The main map keeps its own viewport and highlight settings. If you gained no area, the summary distinguishes revisiting known ground from receiving no valid fixes. Closing the summary releases the session map. **Explore** retains the last session's statistics.

## Home Screen Widgets

Open **Settings → Explore → Home screen widgets** or hold the app icon on the home screen to add **Today's exploration**. The 2×2 widget shows today's new area, level progress, and recording status for the active database. The 2×4 widget also shows total explored area. Tap the figures to open **Explore**. Tap **Start recording** to confirm in the app or tap the recording status to see location details.

Each database counts new area by local calendar day from the time you install a version with widgets. Only newly explored cells from recording count. Imports, manual drawing, and repeat visits do not add to the daily total. Replacing a database's contents resets its counter. The app requests a refresh on status changes and about once a minute as you gain area. The system schedules the actual update. Widgets follow the app's language and units and receive no database names, coordinates, or tracks.

## Satellites and Recording Quality

The dock follows **Settings → Satellite-Only Unfogging** during preview and recording.

- **Off (default)**. Dotted bars show estimated accuracy for all sources, including network, GNSS, and RTK. All four columns light up for an error of 10 m or less. Three light up for an error over 10 m through 20 m, two for over 20 m through 35 m, and one for more than 35 m.
- **On**. For GNSS and RTK fixes, solid bars use the mean carrier-to-noise density (C/N₀) of the four strongest satellites used in the fix, or all valid readings if fewer than four are available. The first bar lights up with a valid reading. Each additional bar lights up at 15, 20, and 30 dB-Hz respectively. The bars stay empty without a recent satellite fix or valid readings.

The popover shows the number of satellites used, the total visible, and the mean C/N₀ across **all** participating satellites with valid readings. This mean can be lower than the one used for the solid bars. If participation flags are missing, only the total is available. Indicator levels do not affect which fixes clear fog.

**Location** groups GNSS and RTK fixes under satellite positioning and shows network fixes separately. Indoor and unidentified fixes appear when available. Each section shows the accuracy, coordinates, and available speed, altitude, and course readings from a single fix. When the source changes or a fix expires, its previous accuracy clears. With **Satellite-Only Unfogging** enabled, other fixes remain available for preview and the dock popover displays **Waiting for satellite fix**.

The skyplot shows satellites by azimuth and elevation. The adjacent dot grid groups satellites by constellation. Yellow dots indicate satellites used in the fix and blue dots indicate unused satellites. In **Satellite Details**, you can filter by constellation and tap a satellite with angle data to highlight it on the plot. The horizontal axis shows azimuth and the vertical axis shows elevation. Individual C/N₀ readings appear when available. The map, Exploration, and Location share the foreground preview and satellite subscription. Leaving these views or moving the app to the background stops the preview. Satellite readings expire after 10 seconds without updates.

Location diagnostics display the last valid fix time, acceptance rate, filtered vs. total samples, latest filter reason, break count, and total gap duration. Acceptance rate is the share of fixes during recording that pass validation, including valid stationary fixes. After resuming recording, the time since the last fix still counts from the latest valid point, while recording duration excludes paused time. Pausing, resuming, or waiting to confirm a high-speed fix does not increment the break count on its own.

Gap duration is measured between the valid fix before a break and the valid fix when tracking resumes. While recording, you can tap **Break** or **Resume** on the most recent 20 intervals to focus the map on those coordinates. Break coordinates are kept only in memory and are cleared when the session ends or the process exits. The active database stores only the diagnostic summary, never point-by-point locations or satellite history.

When starting or resuming recording, cached fixes predating the current subscription are ignored. When stationary fixes drift within the error radius, the app updates only the timestamp and keeps the fog-clearing anchor fixed. Once sustained movement in a consistent direction is confirmed, it backfills cells along the path from the original anchor. When starting off at a slow walk, the map may take a few seconds to update.

Multiple positioning sources are allowed by default. Network and indoor fixes must have an accuracy within 20 m; on the first write or after moving beyond the previous anchor's error circle, two consistent fixes must arrive within 30 seconds. To clear fog using satellites only, enable **Settings → Satellite-Only Unfogging** while not recording. Only fixes marked by the system as Satellite (GNSS) or RTK are written, while other sources remain usable for preview.

**Settings → Keep Screen On While Recording** is off by default and shared across all databases. When enabled, the screen stays awake while recording in the foreground. Moving to the background, pausing, or ending the session restores system auto-sleep, and returning to the foreground while recording is active keeps the screen on again.

## Wi-Fi Auto-Pause

Open **Settings → Wi-Fi Auto-Pause** to add the currently connected network or enter a network name manually. Auto-pause turns on automatically when the first network is added and can be toggled off or removed anytime. This local list is shared across all databases and performs exact, case-sensitive SSID matching—all access points sharing that name match. No password is required.

- Connecting to a listed network while recording saves progress and pauses the timer and fog clearing; the record button switches to a pause icon. Networks already connected when starting a recording are checked immediately as well. Live location remains viewable in the foreground while paused.
- After leaving listed networks, the app waits 5 seconds and reconfirms that no listed network is connected before resuming the existing session from the new position. If network state cannot be read, recording stays paused. Turning off the rule also ends a Wi-Fi pause.
- Press and hold the record button to permanently end the session. Leaving a network never restarts a session that was ended manually. The existing background task is preserved while paused; if the system freezes or terminates it, resumption remains subject to system scheduling and background location permissions.

## Recording Modes

Choose **Settings → Recording mode** or tap the signal bars in the dock and switch modes at the bottom of the popover. Switching during a session preserves the elapsed timer and gained area. The selection is stored locally and shared across all databases. All three modes request location updates at 1-second intervals; actual delivery depends on the system.

- **Auto** (default) shows the detected movement state beside accuracy. High-speed travel is confirmed only after two consecutive segments agree in speed and direction, at which point the first segment is backfilled. Movement returns to normal when speed drops below 160 km/h to reduce rapid switching near the threshold.
- **Standard** is suited for walking, cycling, and driving, filtering jumps over 200 km/h.
- **High Speed** is suited for high-speed rail and flights, capped at 1,300 km/h. An initial displacement can be recorded immediately if it agrees with system-reported speed and course; otherwise it waits for subsequent fixes to confirm. Auto mode enforces the same speed cap.

During brief weak-signal intervals or dropped reports, long-distance segments are backfilled only when speed and direction corroborate each other. After more than 15 seconds without a valid position or after a background task suspension, tracking resumes as a new segment. Stopping recording or switching modes discards unconfirmed jump candidates.

## Background Recording

Once background location is granted, starting a recording requests a HarmonyOS continuous location task. Tapping the system notification returns to the map, and ending the session removes the notification along with the task. This [system task notification](https://developer.huawei.com/consumer/cn/doc/harmonyos-guides/bgtask-design-formula/) is independent of the optional background alerts. Foreground-only recording does not request a continuous task.

The system may freeze background location when the device stays [stationary for an extended period](https://developer.huawei.com/consumer/cn/doc/harmonyOS-faqs/faqs-background-tasks-13/). Upon receiving a [continuous task pause event](https://developer.huawei.com/consumer/cn/doc/harmonyos-references/js-apis-resourceschedule-backgroundtaskmanager/), the app saves progress and pauses the timer. Once reactivated, recording resumes from the next valid fix, ignores buffered fixes from the pause, and never bridges across the break. Returning to the foreground verifies the active system task; if the user or system has stopped it, the app preserves the session and lets you choose to continue or stop.

## Multiple Databases

To open the database selector, choose **Settings → Databases**, tap the database name on **Explore**, **Databases** in the bottom-left summary, or **Switch** in **Settings → Archives & backups**. Switching from **Archives & backups** returns to that page and refreshes explored area, local snapshots, and backup status. Creating a new database automatically opens the empty database, and the active selection persists across app launches. End any active recording before managing databases.

- Each database independently stores explored cells, area, level, recording session, local snapshots, and backup progress. Recording, drawing, erasing, route imports, archive restores, and exports apply only to the current database. Basemaps, fog styles, and dock display preferences are shared.
- Tap the more button beside another database and choose **Merge into Current Database**. Preview the gained area and resulting total; confirming merges only newly explored regions. The source database stays unchanged, and a pre-merge local snapshot is created first if the target database already has data.
- The more menu also allows renaming or deleting a database. Neither the Primary database nor the active database can be deleted. Deleting another database requires confirmation and removes its local snapshots while leaving remote backups intact.

## Experiments

Open **Settings → General → Experiments**. The two route options start off and apply to all databases. Calculations use only the current database. Stop recording before searching for roads or checking tracks.

- **Nearby unexplored roads**. Center the map on an area or tap the location arrow to return to your position. Tap **Find roads** to request walking routes to eight points about 800 m from the map center. Each route must be at most 1.8 km long and have an unexplored stretch of at least 40 m within 1 km of the center. The list shows the longest qualifying stretch per route, removes duplicates and ranks the results by length. This samples part of the road network. Tap a result to open its walking route.
- **Route exploration estimate**. The planner shows unexplored distance, the percentage of the route that is unexplored and the estimated new area. Distance uses the unexplored fraction of the corrected path and the total distance from the routing service. Repeated stretches count toward distance each time, but each new cell counts only once toward area. Gaps between route segments stay empty. Estimates leave the database unchanged.
- **Exploration routes**. Tap **Explore more** to compare alternatives. Walking and cycling try temporary waypoints on either side of the route. Driving uses alternatives from Huawei Maps. Bus routes do not support this option. The planner keeps all your stops and tries changing only the longest leg. It picks the route that adds the most new area, provided it improves on the original and increases neither distance nor time by more than 25%. If the original has no time estimate, only the distance limit applies. Tap **Original route** to switch back. Editing stops or changing travel mode resets the comparison. Navigation, export and import use the displayed route.
- **Check unusual tracks**. Tap **Start check** for an on-device scan of explored cells. It flags isolated groups of up to six cells separated from other tracks by more than five cells, and single-cell-wide straight tracks extending at least 1 km from an endpoint. The list shows up to 30 locations. Stored cells cannot tell you when or how fast you traveled, so some results may be genuine trips. Tap a location to inspect the map. Choose **Draw** to fill in a gap, **Erase** to remove extra marks or **Back to list** to leave it unchanged.

Closing a route or finishing an edit restores the previous results, scroll position and map view. An unchanged walking preview closes immediately. Discarding unsaved edits requires confirmation. To update the results after editing, run the search or check again. Leaving **Experiments** clears the list.

Nearby searches send the map center and sample points to Huawei Maps. **Explore more** may send temporary waypoints. Cell comparisons and gain estimates run on your device. Canceling a search or check discards pending results.

## Route Planning

When recording is off, open **Tools → Plan route** and pick a start and destination. To keep both endpoints, tap **Add stop** and then tap the map. For additional stops, tap the stop count and choose the leg where you want to insert a point. Cancel insertion to leave the route unchanged. Tapping the map outside insertion mode appends a new destination. Undo removes the most recent addition, including one inserted between existing stops. You can also clear the route or tap the double arrow to frame it on the map.

- **Walk**, **Cycle**, **Drive**, and **Bus** send the selected points to [Huawei Map Kit route planning](https://developer.huawei.com/consumer/cn/doc/harmonyos-references/map-navi-api/) to calculate each leg in sequence. If routing fails, retry, adjust your points, or choose another travel mode.
- **Bus** requests routes without subway legs and checks every section. For each pair of waypoints, OH FOW picks the first complete option with at least one bus ride and only walking connections. Bus planning is available in mainland China. For intercity trips, adjacent waypoints must be within 100 km of one another in a straight line.
- Tap the bus summary to see line directions, boarding and alighting stops, stop counts, and walking distances between transfers. Bus sections are blue and walking sections are teal. During guidance, tap the bus icon to reopen the itinerary. The current bus leg shows where to get off. Travel times are estimates.
- **Export GPX** saves the route as a GPX 1.1 track in WGS84 coordinates without modifying exploration data; you can keep editing or import it later.
- **Import** previews the gained area and resulting level from the GPX data. Go back to continue planning, or tap **Confirm Merge** to add the new cells. If the database already contains exploration data, OH FOW takes a snapshot before merging. Export GPX first to keep the route.
- **Navigate** tracks your position in the foreground and shows the next turn, remaining distance, and time left based on the planned duration. Completed sections turn gray. After panning or viewing the full route, tap the location arrow to resume following.
- Before joining the route or after going off course, the app shows the distance and approximate direction to the route. Turn cues are estimated from the route geometry. Guidance pauses when the position is unreliable. Voice prompts, lane guidance, and automatic rerouting are unavailable.
- Guidance starts with recording off. The dock keeps the level ring, current database, exploration metric, and signal popover in view. Tap the location arrow to return to your position. Hold the center button to start or stop recording without leaving guidance. The dock shows the area gained and time elapsed while recording. Only positions that pass the recording filters clear fog. Ending guidance or pressing Back returns to your route plan. If recording is active, OH FOW asks you to confirm stopping and saving it first.

## Drawing Routes

When not recording, open **Actions → Draw Route**. Drag with one finger across the map and lift to preview cleared fog and gained area; a single tap reveals one cell. Zooming the map or changing **Path Width** does not alter which cells are written.

- **Move** lets you pan and zoom the map. Switching back to **Draw** begins a new stroke each time you touch down.
- **Connect** joins sequential taps with straight lines. You can switch to **Move** to adjust the view and return to **Connect** to continue. Tap **End Segment** so the next tap starts a separate line segment.
- You can undo and redo stroke by stroke or point by point. To keep the route geometry, tap **Export GPX** first—every stroke and line segment is saved separately, including sections overlapping already explored areas.
- Tap **Save** to write only newly explored cells to the active database while creating a pre-draw local snapshot. To revert a saved drawing, select that snapshot under **Settings → Archive & Backup → Local Snapshots** and replace local data. Replacing also removes any progress made after that snapshot, so inspect the preview carefully first.

## Erasing Tracks

When not recording, tap the edit icon (square with pencil) on the dock and choose **Eraser** in the **Actions** panel. Use **Move** to find the area you want to edit.

- **Single Cell** automatically zooms to level 19, displaying explored cells in blue. Tap or drag and release to erase the single cell under the release point, marked in red as pending removal.
- **Brush** works at street-level zoom (above level 15); choose a brush size and paint along the track. Every stroke supports undo and redo.
- All edits can be canceled before saving. Confirming creates a pre-erase snapshot and writes the changes in the same database transaction. To recover prior tracks, merge the pre-edit snapshot from **Settings → Archive & Backup → Local Snapshots**. If an older VRSS file still contains erased regions, use **Export Explored Area Only** to export a clean map.

## Import and Export

- Tap the gear icon on the dock and select **Archives & backups**. You can create or export snapshots while recording, though importing requires stopping recording first. The system file picker accepts FWSS and VRSS files and detects the format from file contents.
- **Import GPX Track** supports UTF-8 track segments and routes, keeps separate segments disconnected, and ignores standalone waypoints. Timestamped trackpoints split into a new segment whenever the interval exceeds 15 seconds, timestamps are not strictly increasing, an adjacent point lacks a timestamp, or implied speed exceeds 1,300 km/h. If a single point exceeds the speed limit in both directions while its neighbors connect normally, that isolated outlier is skipped. Routes and tracks without timestamps are drawn with their original segmentation.
- The import preview shows split segments, skipped points, gained area, and merged level. Confirming merges only new areas without saving raw tracks. A single GPX file is limited to 24 MiB and 250,000 points; longer routes must be split.
- **Export VRSS** can export only the explored area, or use an existing merged VRSS source file to preserve its badges, pins, and daily records while updating only the map with newly explored areas. Because the app database stores only exploration cells, keep your original VRSS file if you plan to reuse it on future exports.
- Restore previews default to merging only newly discovered areas. Choosing **Replace Local Data** shows any area that would be lost and requires a second confirmation. Whenever local data already exists, restoring an archive or importing a track automatically saves a local snapshot first. Uninstalling the app removes local databases and sandboxed snapshots.
- Local snapshots share unchanged bitmaps with the live map. After creating a snapshot, a block's prior bitmap is preserved only when that block is first modified. Deleting one snapshot never affects other snapshots. Full FWSS files are generated only when exporting a local snapshot or backing up to WebDAV.

## Exploration Calendar and Map Diff

Tap **Calendar** on **Explore** to view WebDAV snapshots for the active database by device local date. Single and double dots on the calendar indicate one or multiple snapshots on that day. Dates represent backup timestamps, so changes spanning multiple days cannot be attributed to a single exploration day.

Tap the month header to jump by year. Selecting a snapshot defaults to comparing it with the previous snapshot, or with the current local map if it is the earliest snapshot. Tap **Baseline** or **Compare** to choose any two snapshots. When a day has multiple snapshots, tap the date to pick by time, format, and file size, or compare that day's first and last snapshots directly. Selecting a snapshot in **Backup History** also lets you compare it directly against the previous snapshot or the current map.

Opening the calendar fetches only the directory listing; selected snapshots are downloaded only after tapping **View Map Diff**. When comparing two snapshots, the top toggle switches between **Before / Diff / After**; when comparing against local data, it shows **Snapshot / Diff / Current**. Panning and pinch-zooming preserve the viewport across layer switches. Tap **Added** or **Removed** at the bottom to isolate either region. Teal indicates added areas, coral indicates removed areas, and warm gold stays reserved for live recording on the main map. Comparing snapshots never restores data or writes exploration records.

## Backup

In **Archives & backups**, connect a WebDAV service supporting HTTPS and Basic authentication. The server URL should be the final WebDAV endpoint using a system-trusted certificate. Username and password are stored in the system secure credential store and verified by read-back before reporting connection success.

All databases share one WebDAV connection while storing snapshots in separate directories. The root directory is relative to the server URL, may contain non-ASCII characters and spaces, and defaults to the server root when left blank. With root set to `Fow`, the Primary database always uses `Fow/Databases/Primary.fwdb/Snapshots/`, and a database named `Flight` uses `Fow/Databases/Flight.fwdb/Snapshots/`. If the endpoint URL already includes a database path, the app resolves the corresponding directory for the active database. Tap **WebDAV** to view the snapshot directory and auto-backup settings for the current database.

If credentials are temporarily unreadable, unlock the device and tap **Retry Reading**. If credentials are missing, tap **Reconnect** and re-enter the original server URL, username, password, and root directory to test and save. To change a password, tap **WebDAV → Update Connection** directly without disconnecting first.

A local digest of the server URL, username, and resolved snapshot directories is saved to verify reconnection targets. Reconnecting to the same location preserves each database's backup progress and auto-backup settings. If both old credentials and the digest are unavailable, verify that the server, account, and directories match completely before selecting **Same location, keep settings**. Switching to a different location resets local backup progress and turns off auto-backup across databases while leaving historical snapshots on the server untouched.

New databases have auto-backup disabled by default. Each database can independently configure daily backups and Wi-Fi-only restrictions. Renaming a secondary database writes new backups to the new directory without touching the old one; creating a new database with the original name lets you inspect the old directory's backup history again. Disconnecting WebDAV turns off auto-backup for all databases.

Connection testing lists the snapshot directory, then writes, reads back, and deletes a randomly named test file. It prompts before creating missing directories during a test. Once connected, backups automatically create missing subdirectories as needed. Backup history and restores read from the same snapshot directory and never move or delete files in other directories.

In **Backup History**, tapping a snapshot and choosing **Inspect Restore Preview** downloads, verifies, and diffs it against the map before writing anything on confirmation. The history page caches the most recent preview in memory. Selecting it again reuses the cached result if the server confirms the file is unchanged and local exploration data has not changed. When the server does not support version validation, the file is re-downloaded and redundant diffing is skipped if the content is identical.

Manual backup is available anytime. Daily auto-backup is off by default and defaults to Wi-Fi-only when first enabled. Changes are checked via system scheduling, on returning to the foreground, and when stopping recording, deduplicated by device local date and content digest. A successful manual backup also updates that day's backup status. Background schedule timing is determined by the system.

New FWSS backups use the filename `Snapshot-YYYYMMDDTHHmmss±HHmm.fwss`. Both manual and automatic backups upload via standard `PUT`, overwriting only files with the same name while preserving older snapshots. Backup state updates only after upload and byte-for-byte read-back verification succeed. Backup history supports restoring from existing FWSS or VRSS files. Disconnecting removes local credentials while keeping server files intact. Because snapshots contain location-related data, use a private directory.

## Data and Validation Boundaries

When a database opens, the app counts explored cells and finds the four extreme points during the area calculation. Opening **Explore** reuses these results. The dot map loads its land mask asynchronously and computes the global and local views in a background task. Large databases send only block IDs to the task.

Whenever a valid fix adds new exploration cells, modified 64 × 64 bitmap blocks (512 bytes each) and session state are immediately written to the local relational database. While valid fixes continue arriving without adding new cells, session state is saved roughly every 15 seconds. The app saves the last camera viewport and never stores point-by-point trip logs. Fixes with an accuracy radius over 35 m, age over 15 seconds, or clear jumps are filtered out. Area is calculated row by row by latitude. Single snapshots are capped at 100 MiB for import, export, and network transfer.

## Development

Run npm commands from the repository root. Other paths and commands in this section are relative to `harmony/`. Run `npm ci` before opening `harmony/` in DevEco Studio for the first time and after dependency updates.

The postinstall script copies fflate, js-md5, and sax from the root installation into `harmony/node_modules/` and creates their OHPM manifests. Hvigor needs these files inside the HarmonyOS project to include their bytecode in the HAP. The [root lockfile](../package-lock.json) pins the versions for both host tests and device builds. If install scripts are disabled, run `node scripts/prepare-ohpm.mjs` from `harmony/` before syncing in DevEco Studio. The command-line build runs that step automatically.

### Host Tests

Requires Node.js 24, Bash, a C++17 compiler, Node-API headers, and zlib. On macOS, use Xcode Command Line Tools; on Ubuntu, install `build-essential` and `zlib1g-dev`. Set `NODE_INCLUDE_DIR` to the directory containing `node_api.h` if needed.

```sh
npm ci
npm test
```

Tests load ArkTS services via `scripts/register-arkts.mjs` and run against SQLite alongside the app's C++ fog-rendering and snapshot-comparison code. External platform APIs such as location, background tasks, and WebDAV are provided by test doubles, requiring no device, Map Kit account, or signing setup.

### Building the HAP

Install DevEco Studio with HarmonyOS SDK 26 and the native toolchain. On macOS, run the command below; the script invokes DevEco Studio's bundled Node, JDK, OHPM, and Hvigor.

```sh
npm run build
```

The default installation path is `/Applications/DevEco-Studio.app/Contents`. Set `DEVECO_STUDIO_HOME` to the corresponding `Contents` directory for a custom location, or set `DEVECO_SDK_HOME` for a separate SDK path. The first build requires internet access to install OHPM dependencies.

On Ubuntu, install JDK 21 and `libgl1`, then set `DEVECO_CLI_CLT_PATH` to the extracted `command-line-tools` directory containing `bin/` and `sdk/`. To reproduce the release build, run `npm run build -- -p buildMode=release`.

Without local configuration, the default bundle name is `me.asaki.ohfow`, producing `entry/build/default/outputs/default/entry-default-unsigned.hap`. This package verifies compilation and packaging without online map services configured.

For CI builds and release instructions, see [Publishing a Release](../README.md#publishing-a-release).

### Map Kit and Device Signing

1. Register your HarmonyOS app in [AppGallery Connect](https://developer.huawei.com/consumer/cn/service/josp/agc/index.html), enable Map Kit for the app, and link your signing certificate as required in the console.
2. Run `cp app.local.example.json app.local.json`, then fill in your registered `bundleName` and OAuth `clientId`. Keep double quotes around the decimal `clientId` string to preserve precision; no client secret is required.
3. Configure debug signing in DevEco Studio for the same bundle name. For CLI builds, copy the matching object from the generated `signingConfigs` array into `signing-config.local.json`, keeping certificates and keys outside the repository. Do not commit `build-profile.json5` containing signing configuration.
4. Re-run `npm run build`. The signed package is written to `entry/build/default/outputs/default/entry-default-signed.hap`. Verify basemaps, route planning, foreground/background recording, and tapping the notification to return to the map on a physical device.

Both local JSON files are gitignored. Hvigor injects the bundle name and `client_id` into the build manifests without modifying tracked source files. Changing the bundle name uses a separate app sandbox; export any exploration data you want to keep before switching signatures or uninstalling.

### Land Mask and Dependencies

The dot map's land mask is derived from [Natural Earth 1:50m Land](https://www.naturalearthdata.com/downloads/50m-physical-vectors/50m-land/). `land.bin` is a 2048 × 1024 offline land bitmap of equirectangular samples spanning 90° N to 90° S; footprints are computed exclusively on-device. To regenerate the mask, download the [vector dataset](https://naturalearth.s3.amazonaws.com/50m_physical/ne_50m_land.zip) and run both commands in `harmony/`.

```sh
unzip -p ne_50m_land.zip ne_50m_land.shp | node scripts/land.mjs
node scripts/widget-globe.mjs
```

The second command generates the widget background, `widget_globe.svg`, from the offline land mask. The globe uses a fixed view and contains no personal exploration data.

FWSS and VRSS encoding is implemented in [Archive.ts](entry/src/main/ets/core/Archive.ts) and [Model.ts](entry/src/main/ets/core/Model.ts).

Open **Settings → About → Open Source Licenses** to read and copy dependency licenses offline. During builds, [collectLicenses](entry/hvigorfile.ts) reads package names, versions, license information, and notice files from the dependencies resolved by Hvigor. It generates `entry/build/generated/licenses/rawfile/third-party-licenses.json` for the HAP. Generated notices stay out of Git. If a dependency lacks a license file, the build fails with the package name and version.
