import React, { createContext, useState, useEffect, useContext, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_ROUTE_ORDER_PREFIX = '@drv_route_arrangement_v1_';

const GroupRouteContext = createContext(null);

/**
 * Computes Haversine great-circle distance in meters between two { lat, lng } coordinates.
 * Mirrors the `haversine` implementation in `drv/delivery/route_map.php`.
 *
 * @param {{ lat: number, lng: number }} a
 * @param {{ lat: number, lng: number }} b
 * @returns {number} Distance in meters
 */
export function haversineDistance(a, b) {
  if (!a || !b || typeof a.lat !== 'number' || typeof b.lat !== 'number') {
    return Infinity;
  }
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371e3;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * Orders geocoded stops using greedy nearest-neighbor starting from `startPos`.
 * Mirrors `orderWaypoints(start, points)` in `drv/delivery/route_map.php`.
 *
 * @param {{ lat: number, lng: number }} startPos
 * @param {Array<Object>} stops Array of stop objects containing numeric `lat` and `lng`
 * @returns {Array<Object>} Ordered array of stops
 */
export function computeNearestNeighborOrder(startPos, stops) {
  if (!Array.isArray(stops) || stops.length <= 1) return stops ? stops.slice() : [];
  const origin = startPos || { lat: stops[0].lat, lng: stops[0].lng };
  const unvisited = stops.slice();
  const ordered = [];
  let cur = origin;

  while (unvisited.length > 0) {
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < unvisited.length; i++) {
      const d = haversineDistance(cur, unvisited[i]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const nextStop = unvisited.splice(bestIdx, 1)[0];
    ordered.push(nextStop);
    cur = nextStop;
  }

  return ordered;
}

/**
 * GroupRouteProvider manages Group Delivery Batches and Stop Arrangement across DashboardScreen and RouteMapScreen.
 * Supports:
 * 1. Selecting specific active waybills into a Group Delivery Batch (or including all active stops).
 * 2. Custom Manual Stop Arrangement (Move Up / Move Down / Move to Top) or Auto Nearest GPS Optimization.
 * 3. Persistent per-rider storage in AsyncStorage so Dashboard and RouteMap stay synchronized.
 */
export function GroupRouteProvider({ children, riderKey = 'default' }) {
  const [groupName, setGroupName] = useState('Express Batch #1');
  // Ordered list of barcodes in the rider's arranged sequence
  const [arrangedBarcodes, setArrangedBarcodes] = useState([]);
  // Subset of barcodes explicitly included in the active Group Delivery (empty = all active stops)
  const [groupBarcodes, setGroupBarcodes] = useState([]);
  // 'manual' | 'auto'
  const [routeMode, setRouteMode] = useState('manual');
  const [isLoaded, setIsLoaded] = useState(false);

  const storageKey = `${STORAGE_ROUTE_ORDER_PREFIX}${riderKey}`;

  useEffect(() => {
    let mounted = true;
    async function loadSavedState() {
      try {
        const raw = await AsyncStorage.getItem(storageKey);
        if (raw && mounted) {
          const parsed = JSON.parse(raw);
          if (typeof parsed.groupName === 'string' && parsed.groupName.trim()) {
            setGroupName(parsed.groupName);
          }
          if (Array.isArray(parsed.arrangedBarcodes)) {
            setArrangedBarcodes(parsed.arrangedBarcodes.map(String));
          }
          if (Array.isArray(parsed.groupBarcodes)) {
            setGroupBarcodes(parsed.groupBarcodes.map(String));
          }
          if (parsed.routeMode === 'auto' || parsed.routeMode === 'manual') {
            setRouteMode(parsed.routeMode);
          }
        }
      } catch (err) {
        console.warn('Failed to load group route arrangement:', err);
      } finally {
        if (mounted) setIsLoaded(true);
      }
    }
    loadSavedState();
    return () => {
      mounted = false;
    };
  }, [storageKey]);

  const persistState = useCallback(
    async (nextState) => {
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify(nextState));
      } catch (err) {
        console.warn('Failed to save group route arrangement:', err);
      }
    },
    [storageKey]
  );

  /**
   * Saves a newly created or updated Group Delivery Batch & Arrangement.
   *
   * @param {Object} params
   * @param {string} [params.name]
   * @param {string[]} params.orderedBarcodes
   * @param {string[]} [params.selectedGroupBarcodes]
   * @param {'manual'|'auto'} [params.mode]
   */
  const saveGroupArrangement = useCallback(
    ({ name, orderedBarcodes, selectedGroupBarcodes, mode }) => {
      const nextName = name !== undefined ? name : groupName;
      const nextOrdered = Array.isArray(orderedBarcodes)
        ? orderedBarcodes.map(String)
        : arrangedBarcodes;
      const nextGroup = Array.isArray(selectedGroupBarcodes)
        ? selectedGroupBarcodes.map(String)
        : groupBarcodes;
      const nextMode = mode || routeMode;

      setGroupName(nextName);
      setArrangedBarcodes(nextOrdered);
      setGroupBarcodes(nextGroup);
      setRouteMode(nextMode);

      persistState({
        groupName: nextName,
        arrangedBarcodes: nextOrdered,
        groupBarcodes: nextGroup,
        routeMode: nextMode,
      });
    },
    [groupName, arrangedBarcodes, groupBarcodes, routeMode, persistState]
  );

  /**
   * Clears any active subset filter while preserving or resetting custom order.
   */
  const clearGroupBatch = useCallback(() => {
    setGroupBarcodes([]);
    persistState({
      groupName: 'Express Batch #1',
      arrangedBarcodes,
      groupBarcodes: [],
      routeMode,
    });
  }, [arrangedBarcodes, routeMode, persistState]);

  /**
   * Moves a single barcode up or down in the arrangement sequence.
   *
   * @param {string} barcode
   * @param {'up'|'down'|'top'} direction
   * @param {string[]} currentListBarcodes Fallback full list of barcodes if arrangedBarcodes is empty
   */
  const moveStopInArrangement = useCallback(
    (barcode, direction, currentListBarcodes = []) => {
      const bc = String(barcode);
      const base =
        arrangedBarcodes.length > 0
          ? [...arrangedBarcodes]
          : currentListBarcodes.map(String);

      // Ensure any new barcodes in currentListBarcodes are present
      currentListBarcodes.forEach((itemBc) => {
        const s = String(itemBc);
        if (!base.includes(s)) base.push(s);
      });

      const idx = base.indexOf(bc);
      if (idx === -1) return;

      if (direction === 'up' && idx > 0) {
        const temp = base[idx - 1];
        base[idx - 1] = base[idx];
        base[idx] = temp;
      } else if (direction === 'down' && idx < base.length - 1) {
        const temp = base[idx + 1];
        base[idx + 1] = base[idx];
        base[idx] = temp;
      } else if (direction === 'top' && idx > 0) {
        base.splice(idx, 1);
        base.unshift(bc);
      } else {
        return;
      }

      setArrangedBarcodes(base);
      setRouteMode('manual');
      persistState({
        groupName,
        arrangedBarcodes: base,
        groupBarcodes,
        routeMode: 'manual',
      });
    },
    [arrangedBarcodes, groupName, groupBarcodes, persistState]
  );

  /**
   * Given an array of raw delivery items, returns them sorted according to `arrangedBarcodes`,
   * placing active/grouped stops first in exact sequence order.
   *
   * @param {Array<Object>} deliveries
   * @param {Object} [options]
   * @param {boolean} [options.onlyGroupIfActive] When true and a group batch is active, filters to only grouped stops
   * @returns {Array<Object>}
   */
  const getArrangedDeliveries = useCallback(
    (deliveries, options = {}) => {
      if (!Array.isArray(deliveries) || deliveries.length === 0) return [];
      const { onlyGroupIfActive = false } = options;

      let pool = deliveries.slice();
      if (onlyGroupIfActive && groupBarcodes.length > 0) {
        const groupSet = new Set(groupBarcodes.map(String));
        const matched = pool.filter((d) => groupSet.has(String(d.barcode)));
        if (matched.length > 0) {
          pool = matched;
        }
      }

      if (arrangedBarcodes.length === 0 && groupBarcodes.length === 0) {
        return pool;
      }

      const orderMap = new Map();
      arrangedBarcodes.forEach((bc, i) => orderMap.set(String(bc), i));

      const groupSet = new Set(groupBarcodes.map(String));

      return pool.slice().sort((a, b) => {
        const bcA = String(a.barcode || '');
        const bcB = String(b.barcode || '');

        // If a group batch is active (and we are showing all items on Dashboard),
        // prioritize grouped items at the top of the dispatch queue
        if (!onlyGroupIfActive && groupSet.size > 0) {
          const inGroupA = groupSet.has(bcA);
          const inGroupB = groupSet.has(bcB);
          if (inGroupA !== inGroupB) return inGroupA ? -1 : 1;
        }

        const idxA = orderMap.has(bcA) ? orderMap.get(bcA) : Number.MAX_SAFE_INTEGER;
        const idxB = orderMap.has(bcB) ? orderMap.get(bcB) : Number.MAX_SAFE_INTEGER;

        if (idxA !== idxB) return idxA - idxB;
        return 0;
      });
    },
    [arrangedBarcodes, groupBarcodes]
  );

  const hasActiveGroup = groupBarcodes.length > 0;

  return (
    <GroupRouteContext.Provider
      value={{
        groupName,
        arrangedBarcodes,
        groupBarcodes,
        hasActiveGroup,
        routeMode,
        isLoaded,
        saveGroupArrangement,
        clearGroupBatch,
        moveStopInArrangement,
        getArrangedDeliveries,
      }}
    >
      {children}
    </GroupRouteContext.Provider>
  );
}

export function useGroupRoute() {
  const ctx = useContext(GroupRouteContext);
  if (!ctx) {
    throw new Error('useGroupRoute must be used within a GroupRouteProvider');
  }
  return ctx;
}
