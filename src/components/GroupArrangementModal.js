import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useGroupRoute, computeNearestNeighborOrder } from '../context/GroupRouteContext';

/**
 * GroupArrangementModal allows riders to:
 * 1. Create / Name a Group Delivery Batch (e.g., "Morning Dispatch Batch").
 * 2. Check / uncheck waybills to include in the Group Delivery (Select All Active / Clear).
 * 3. Arrange the exact stop sequence (#01, #02, #03...) via Move Up, Move Down, Move to Top (#1),
 *    or 1-tap "Auto Nearest" GPS optimization (matching `drv/delivery/route_map.php`).
 * 4. Save the arrangement or immediately launch "Start Group Route" on the Map.
 */
export default function GroupArrangementModal({
  visible,
  onClose,
  deliveries = [],
  onStartRouting,
  geocodedLookup = {},
  riderLocation = null,
}) {
  const { colors, isDark } = useTheme();
  const {
    groupName,
    arrangedBarcodes,
    groupBarcodes,
    routeMode,
    saveGroupArrangement,
    clearGroupBatch,
  } = useGroupRoute();

  const [batchTitle, setBatchTitle] = useState(groupName || 'Express Batch #1');
  const [orderedItems, setOrderedItems] = useState([]);
  const [selectedSet, setSelectedSet] = useState(new Set());
  const [mode, setMode] = useState(routeMode || 'manual');
  const [optimizing, setOptimizing] = useState(false);

  // Sync modal state whenever opened
  useEffect(() => {
    if (!visible) return;

    setBatchTitle(groupName || 'Express Batch #1');
    setMode(routeMode || 'manual');

    // Only consider active/non-delivered stops first, followed by delivered stops at bottom if any
    const activeStops = deliveries.filter(
      (d) => (d.status || '').toUpperCase() !== 'DELIVERED'
    );
    const basePool = activeStops.length > 0 ? activeStops : deliveries;

    // Sort basePool according to saved arrangedBarcodes
    const orderMap = new Map();
    arrangedBarcodes.forEach((bc, idx) => orderMap.set(String(bc), idx));

    const sorted = basePool.slice().sort((a, b) => {
      const bcA = String(a.barcode || '');
      const bcB = String(b.barcode || '');
      const idxA = orderMap.has(bcA) ? orderMap.get(bcA) : Number.MAX_SAFE_INTEGER;
      const idxB = orderMap.has(bcB) ? orderMap.get(bcB) : Number.MAX_SAFE_INTEGER;
      return idxA - idxB;
    });

    setOrderedItems(sorted);

    // Pre-select saved group barcodes if valid, otherwise select all active stops by default
    const availableBarcodes = new Set(sorted.map((d) => String(d.barcode)));
    const validSavedGroup = groupBarcodes
      .map(String)
      .filter((bc) => availableBarcodes.has(bc));

    if (validSavedGroup.length > 0) {
      setSelectedSet(new Set(validSavedGroup));
    } else {
      setSelectedSet(new Set(sorted.map((d) => String(d.barcode))));
    }
  }, [visible, deliveries, groupName, arrangedBarcodes, groupBarcodes, routeMode]);

  function formatRecipient(name, barcode) {
    if (!name) return `Consignee #${barcode || '—'}`;
    const t = String(name).trim();
    if (/^[\d\s,.-]+$/.test(t)) return `Delivery #${barcode || '—'}`;
    if (t.includes(',')) {
      const parts = t.split(',').map((s) => s.trim());
      if (parts.length >= 2 && parts[0] && parts[1]) {
        const tc = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
        return `${tc(parts[1])} ${tc(parts[0])}`;
      }
    }
    return t;
  }

  function toggleBarcodeSelection(barcode) {
    const bc = String(barcode);
    setSelectedSet((prev) => {
      const next = new Set(prev);
      if (next.has(bc)) {
        next.delete(bc);
      } else {
        next.add(bc);
      }
      return next;
    });
  }

  function selectAll() {
    setSelectedSet(new Set(orderedItems.map((d) => String(d.barcode))));
  }

  function deselectAll() {
    setSelectedSet(new Set());
  }

  function moveItem(index, direction) {
    setOrderedItems((prev) => {
      const next = prev.slice();
      if (direction === 'up' && index > 0) {
        const tmp = next[index - 1];
        next[index - 1] = next[index];
        next[index] = tmp;
      } else if (direction === 'down' && index < next.length - 1) {
        const tmp = next[index + 1];
        next[index + 1] = next[index];
        next[index] = tmp;
      } else if (direction === 'top' && index > 0) {
        const [item] = next.splice(index, 1);
        next.unshift(item);
      }
      return next;
    });
    setMode('manual');
  }

  /**
   * Auto-arranges the selected stops by nearest distance from the rider's location
   * (mirroring `chkAutoOrder` in `drv/delivery/route_map.php`).
   */
  function handleAutoNearestSort() {
    if (orderedItems.length <= 1) return;
    setOptimizing(true);
    setTimeout(() => {
      const withCoords = orderedItems.map((item, idx) => {
        const bc = String(item.barcode);
        const geo = geocodedLookup[bc];
        const lat = geo?.lat ?? (parseFloat(item.lat) || 41.579 + idx * 0.04);
        const lng = geo?.lng ?? (parseFloat(item.lng) || -87.921 + idx * 0.04);
        return { ...item, lat, lng };
      });

      const selectedStops = withCoords.filter((d) => selectedSet.has(String(d.barcode)));
      const unselectedStops = withCoords.filter((d) => !selectedSet.has(String(d.barcode)));

      const origin = riderLocation || { lat: 41.8781, lng: -87.6298 };
      const optimizedSelected = computeNearestNeighborOrder(origin, selectedStops);

      setOrderedItems([...optimizedSelected, ...unselectedStops]);
      setMode('auto');
      setOptimizing(false);
    }, 180);
  }

  function buildPayload() {
    // Place selected group items first in their exact arranged sequence, followed by unselected items
    const selectedOrdered = orderedItems
      .filter((d) => selectedSet.has(String(d.barcode)))
      .map((d) => String(d.barcode));
    const unselectedOrdered = orderedItems
      .filter((d) => !selectedSet.has(String(d.barcode)))
      .map((d) => String(d.barcode));

    const finalOrderedBarcodes = [...selectedOrdered, ...unselectedOrdered];

    return {
      name: batchTitle.trim() || 'Express Batch #1',
      orderedBarcodes: finalOrderedBarcodes,
      selectedGroupBarcodes: selectedOrdered,
      mode,
    };
  }

  function handleSaveOnly() {
    const payload = buildPayload();
    saveGroupArrangement(payload);
    onClose?.();
  }

  function handleStartGroupRouting() {
    const payload = buildPayload();
    saveGroupArrangement(payload);
    onClose?.();
    if (onStartRouting) {
      onStartRouting(payload);
    }
  }

  function handleResetGroup() {
    clearGroupBatch();
    onClose?.();
  }

  // Compute dynamic sequence numbers only for checked items in the group
  let groupSeqCounter = 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: colors.cardBorder,
            },
          ]}
        >
          {/* Dark Blue Super-App Modal Header */}
          <View style={[styles.headerBanner, { backgroundColor: colors.primaryBanner }]}>
            <View style={styles.headerTopRow}>
              <View style={styles.headerTitleWrap}>
                <View style={[styles.headerIconBadge, { backgroundColor: '#2563eb' }]}>
                  <Ionicons name="git-branch" size={17} color="#ffffff" />
                </View>
                <View>
                  <Text style={styles.headerEyebrow}>MULTI-STOP DISPATCH PLANNER</Text>
                  <Text style={styles.headerTitle}>Group Delivery & Arrangement</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.closeBtn}
                onPress={onClose}
                activeOpacity={0.75}
              >
                <Ionicons name="close" size={18} color="#ffffff" />
              </TouchableOpacity>
            </View>

            {/* Group Batch Name Input */}
            <View style={styles.batchInputRow}>
              <Ionicons name="layers-outline" size={15} color="#93c5fd" />
              <TextInput
                style={styles.batchInput}
                value={batchTitle}
                onChangeText={setBatchTitle}
                placeholder="Batch name (e.g. Morning Route Group)"
                placeholderTextColor="rgba(203, 213, 225, 0.6)"
              />
              <View style={styles.selectedCountPill}>
                <Text style={styles.selectedCountText}>
                  {selectedSet.size}/{orderedItems.length} Stops
                </Text>
              </View>
            </View>
          </View>

          {/* Ordering Toolbar (Matches Website Auto Nearest + Manual Reorder + Select All) */}
          <View
            style={[
              styles.toolbar,
              {
                backgroundColor: colors.surface,
                borderBottomColor: colors.border,
              },
            ]}
          >
            <View style={styles.toolbarLeft}>
              <TouchableOpacity
                style={[
                  styles.modeChip,
                  mode === 'manual'
                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                    : { backgroundColor: colors.chipBackground, borderColor: colors.cardBorder },
                ]}
                onPress={() => setMode('manual')}
                activeOpacity={0.75}
              >
                <Ionicons
                  name="reorder-three"
                  size={15}
                  color={mode === 'manual' ? colors.textOnPrimary : colors.text}
                />
                <Text
                  style={[
                    styles.modeChipText,
                    { color: mode === 'manual' ? colors.textOnPrimary : colors.text },
                  ]}
                >
                  Manual Order
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.modeChip,
                  mode === 'auto'
                    ? { backgroundColor: colors.primary, borderColor: colors.primary }
                    : { backgroundColor: colors.chipBackground, borderColor: colors.cardBorder },
                ]}
                onPress={handleAutoNearestSort}
                disabled={optimizing}
                activeOpacity={0.75}
              >
                {optimizing ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Ionicons
                    name="sparkles"
                    size={13}
                    color={mode === 'auto' ? colors.textOnPrimary : colors.primary}
                  />
                )}
                <Text
                  style={[
                    styles.modeChipText,
                    { color: mode === 'auto' ? colors.textOnPrimary : colors.text },
                  ]}
                >
                  Auto Nearest
                </Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={selectedSet.size === orderedItems.length ? deselectAll : selectAll}
              activeOpacity={0.7}
            >
              <Text style={[styles.selectAllText, { color: colors.primary }]}>
                {selectedSet.size === orderedItems.length ? 'Clear All' : 'Select All'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Instruction Sub-bar */}
          <View style={styles.subHintRow}>
            <Ionicons name="information-circle-outline" size={14} color={colors.subtext} />
            <Text style={[styles.subHintText, { color: colors.subtext }]}>
              Check waybills for your group batch and use ↑ ↓ arrows to arrange stop sequence.
            </Text>
          </View>

          {/* Scrollable Waybill Sequence List */}
          <ScrollView
            style={styles.listScroll}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {orderedItems.length === 0 ? (
              <View style={styles.emptyBox}>
                <Ionicons name="cube-outline" size={30} color={colors.muted} />
                <Text style={[styles.emptyTitle, { color: colors.text }]}>
                  No active waybills to group
                </Text>
                <Text style={[styles.emptySub, { color: colors.subtext }]}>
                  Assigned deliveries will appear here for batching and route arrangement.
                </Text>
              </View>
            ) : (
              orderedItems.map((item, idx) => {
                const bc = String(item.barcode || '');
                const isSelected = selectedSet.has(bc);
                if (isSelected) groupSeqCounter += 1;
                const displaySeq = isSelected
                  ? String(groupSeqCounter).padStart(2, '0')
                  : '—';

                return (
                  <View
                    key={bc || idx}
                    style={[
                      styles.stopRowCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isSelected ? colors.primary : colors.cardBorder,
                        opacity: isSelected ? 1 : 0.58,
                      },
                    ]}
                  >
                    {/* Checkbox + Sequence Number */}
                    <TouchableOpacity
                      style={styles.checkAndSeqCol}
                      onPress={() => toggleBarcodeSelection(bc)}
                      activeOpacity={0.75}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          {
                            backgroundColor: isSelected ? colors.primary : 'transparent',
                            borderColor: isSelected ? colors.primary : colors.muted,
                          },
                        ]}
                      >
                        {isSelected && (
                          <Ionicons name="checkmark" size={13} color={colors.textOnPrimary} />
                        )}
                      </View>

                      <View
                        style={[
                          styles.seqCircle,
                          {
                            backgroundColor: isSelected ? colors.tint : colors.chipBackground,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.seqCircleText,
                            { color: isSelected ? colors.primary : colors.muted },
                          ]}
                        >
                          {displaySeq}
                        </Text>
                      </View>
                    </TouchableOpacity>

                    {/* Waybill & Consignee Info */}
                    <TouchableOpacity
                      style={styles.stopDetailsCol}
                      onPress={() => toggleBarcodeSelection(bc)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.stopMetaTop}>
                        <Text style={[styles.stopBarcode, { color: colors.primary }]}>
                          WB-{bc}
                        </Text>
                        {item.route ? (
                          <Text
                            style={[styles.stopRouteTag, { color: colors.subtext }]}
                            numberOfLines={1}
                          >
                            · {item.route}
                          </Text>
                        ) : null}
                      </View>

                      <Text style={[styles.stopName, { color: colors.text }]} numberOfLines={1}>
                        {formatRecipient(item.patient_name, bc)}
                      </Text>

                      <Text style={[styles.stopAddr, { color: colors.subtext }]} numberOfLines={1}>
                        {item.full_address || item.address || 'Address not specified'}
                      </Text>
                    </TouchableOpacity>

                    {/* Arrangement Controls (Move First, Up, Down) */}
                    <View style={styles.reorderBtnsCol}>
                      {idx > 1 && (
                        <TouchableOpacity
                          style={[styles.reorderBtn, { backgroundColor: colors.chipBackground }]}
                          onPress={() => moveItem(idx, 'top')}
                          activeOpacity={0.7}
                          accessibilityLabel="Move to first stop"
                        >
                          <Ionicons name="play-skip-back" size={11} color={colors.subtext} style={{ transform: [{ rotate: '90deg' }] }} />
                        </TouchableOpacity>
                      )}

                      <TouchableOpacity
                        style={[
                          styles.reorderBtn,
                          { backgroundColor: colors.chipBackground },
                          idx === 0 && { opacity: 0.35 },
                        ]}
                        onPress={() => moveItem(idx, 'up')}
                        disabled={idx === 0}
                        activeOpacity={0.7}
                        accessibilityLabel="Move stop up"
                      >
                        <Ionicons name="arrow-up" size={14} color={colors.text} />
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.reorderBtn,
                          { backgroundColor: colors.chipBackground },
                          idx === orderedItems.length - 1 && { opacity: 0.35 },
                        ]}
                        onPress={() => moveItem(idx, 'down')}
                        disabled={idx === orderedItems.length - 1}
                        activeOpacity={0.7}
                        accessibilityLabel="Move stop down"
                      >
                        <Ionicons name="arrow-down" size={14} color={colors.text} />
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          {/* Sticky Bottom Footer Actions */}
          <View
            style={[
              styles.footer,
              {
                backgroundColor: colors.surface,
                borderTopColor: colors.border,
              },
            ]}
          >
            {groupBarcodes.length > 0 && (
              <TouchableOpacity
                style={[styles.resetGroupBtn, { borderColor: colors.cardBorder }]}
                onPress={handleResetGroup}
                activeOpacity={0.75}
              >
                <Ionicons name="trash-outline" size={16} color="#ef4444" />
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.saveOrderBtn,
                {
                  backgroundColor: colors.chipBackground,
                  borderColor: colors.cardBorder,
                },
              ]}
              onPress={handleSaveOnly}
              activeOpacity={0.8}
            >
              <Ionicons name="checkmark-done" size={16} color={colors.text} />
              <Text style={[styles.saveOrderText, { color: colors.text }]}>Save Order</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.startRoutingBtn,
                { backgroundColor: colors.primary },
                selectedSet.size === 0 && { opacity: 0.5 },
              ]}
              onPress={handleStartGroupRouting}
              disabled={selectedSet.size === 0}
              activeOpacity={0.85}
            >
              <Ionicons name="navigate" size={15} color={colors.textOnPrimary} />
              <Text style={[styles.startRoutingText, { color: colors.textOnPrimary }]}>
                Start Routing ({selectedSet.size})
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 13, 25, 0.65)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    alignSelf: 'center',
    height: '88%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderWidth: 1,
    overflow: 'hidden',
  },
  headerBanner: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 14,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  headerIconBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerEyebrow: {
    color: '#93c5fd',
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  headerTitle: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  batchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(147, 197, 253, 0.22)',
    paddingHorizontal: 12,
    height: 40,
  },
  batchInput: {
    flex: 1,
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    paddingVertical: 0,
  },
  selectedCountPill: {
    backgroundColor: 'rgba(59, 130, 246, 0.3)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  selectedCountText: {
    color: '#bfdbfe',
    fontSize: 11,
    fontWeight: '800',
  },

  // Toolbar
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  toolbarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  modeChipText: {
    fontSize: 12,
    fontWeight: '800',
  },
  selectAllText: {
    fontSize: 12.5,
    fontWeight: '800',
  },
  subHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  subHintText: {
    flex: 1,
    fontSize: 11.5,
    fontWeight: '600',
  },

  // List
  listScroll: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    gap: 9,
  },
  stopRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: 11,
    gap: 10,
  },
  checkAndSeqCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seqCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seqCircleText: {
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  stopDetailsCol: {
    flex: 1,
    minWidth: 0,
  },
  stopMetaTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  stopBarcode: {
    fontSize: 11.5,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  stopRouteTag: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  stopName: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  stopAddr: {
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  reorderBtnsCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  reorderBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '800',
  },
  emptySub: {
    fontSize: 12.5,
    textAlign: 'center',
    paddingHorizontal: 24,
  },

  // Footer
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 14,
    borderTopWidth: 1,
  },
  resetGroupBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveOrderBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveOrderText: {
    fontSize: 13,
    fontWeight: '800',
  },
  startRoutingBtn: {
    flex: 1.35,
    height: 44,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  startRoutingText: {
    fontSize: 13,
    fontWeight: '800',
  },
});
