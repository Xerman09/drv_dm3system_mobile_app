# DRV Mobile — Feature & Architecture Documentation

This file mirrors and links to the workspace's primary living feature log at `../FEATURE_DOCUMENTATION.md` and tracks architectural rules and updates for `drv-mobile`.

## Recent Milestones
- **v1.0 — Philippine Super-App Ergonomics (Dark Blue Edition)**:
  - Default Dark Blue (`navy`) theme in `src/context/ThemeContext.js`, elevated center Scan dock in `src/navigation/AppNavigator.js`, US-ready Partner Driver Portal sign-in in `src/screens/LoginScreen.js`, and `A -> B` waybill timeline cards in `src/screens/DashboardScreen.js`.
- **Group Delivery Batching & Stop Sequence Arrangement**:
  - Persistent per-rider batching and stop sequencing (`src/context/GroupRouteContext.js`), interactive Multi-Stop Dispatch Planner (`src/components/GroupArrangementModal.js`), inline card reordering, and synchronized OSRM + multi-waypoint Google Maps routing (`src/screens/RouteMapScreen.js`).
- **Mandatory Atomic Git Commit Rule**:
  - Documented in `AGENTS.md` to ensure every completed change is committed automatically with clean, granular Conventional Commits.
