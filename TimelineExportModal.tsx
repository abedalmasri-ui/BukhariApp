import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as Sharing from 'expo-sharing';

const SHARE_COUNT_KEY = '@bukhari_share_count_v1';

export type TimelineExportItem = {
  id: number;
  roleTag: string;
  name: string;
  role: 'self' | 'teacher' | 'student' | 'chain';
  start: number | null;
  end: number | null;
  hasDates: boolean;
  approx: boolean;
  ovStart: number | null;
  ovEnd: number | null;
  ovLabel?: string;
};

export type TimelineExportData = {
  kind: 'narrator' | 'chain';
  title: string;
  subtitle?: string;
  minY: number;
  maxY: number;
  selfBandStart?: number;
  selfBandEnd?: number;
  items: TimelineExportItem[];
};

type Props = {
  data: TimelineExportData | null;
  onClose: () => void;
  isAr: boolean;
  isDark: boolean;
  fmtHijri: (yr?: number | null) => string;
};

async function incrementShareCount() {
  try {
    const mod = await import('@react-native-async-storage/async-storage');
    const raw = await mod.default.getItem(SHARE_COUNT_KEY);
    const current = raw ? parseInt(raw, 10) : 0;
    const next = Number.isFinite(current) && current >= 0 ? current + 1 : 1;
    await mod.default.setItem(SHARE_COUNT_KEY, String(next));
  } catch {
    // Non-critical metric
  }
}

export default function TimelineExportModal({
  data,
  onClose,
  isAr,
  isDark,
  fmtHijri,
}: Props) {
  const cardRef = useRef<any>(null);
  const [cardTheme, setCardTheme] = useState<'light' | 'dark'>('light');
  const [exporting, setExporting] = useState(false);

  if (!data) return null;

  const span = Math.max(10, data.maxY - data.minY);
  const pct = (y: number) =>
    `${Math.max(0, Math.min(100, ((y - data.minY) / span) * 100))}%` as `${number}%`;
  const wPct = (a: number, b: number) =>
    `${Math.max(3, Math.min(100, ((b - a) / span) * 100))}%` as `${number}%`;

  const cardColors =
    cardTheme === 'light'
      ? {
          bg: '#FAF7F0',
          border: '#C9A227',
          innerBorder: '#DFD5C0',
          title: '#16382C',
          sub: '#5A6760',
          text: '#1C2420',
          muted: '#6B756F',
          track: '#EAE3D2',
          selfHighlight: 'rgba(27, 94, 32, 0.08)',
          selfBand: 'rgba(27, 94, 32, 0.10)',
          badgeBg: '#EFE7D4',
          footerBorder: '#DFD5C0',
          gold: '#9B7124',
        }
      : {
          bg: '#111D19',
          border: '#D4A359',
          innerBorder: '#284239',
          title: '#F4DFB0',
          sub: '#A3B5AE',
          text: '#F5F1E6',
          muted: '#9FB0A9',
          track: '#1D2F29',
          selfHighlight: 'rgba(46, 139, 87, 0.16)',
          selfBand: 'rgba(46, 139, 87, 0.14)',
          badgeBg: '#192923',
          footerBorder: '#284239',
          gold: '#D4A359',
        };

  const uiColors = isDark
    ? { sheet: '#131D1A', border: '#2D473E', text: '#F5F1E6', sub: '#A8B5AF', gold: '#D4A359', card: '#1A2824' }
    : { sheet: '#FAF7F0', border: '#DFD5C0', text: '#1C2420', sub: '#5E6B64', gold: '#B68535', card: '#FFFFFF' };

  const handleExport = async () => {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    try {
      // Allow any theme switch or layout update to finish painting
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => setTimeout(resolve, 60))
      );

      const uri = await captureRef(cardRef.current, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });

      const canShare = await Sharing.isAvailableAsync();
      if (!canShare) {
        Alert.alert(
          isAr ? 'المشاركة غير متاحة' : 'Sharing Unavailable',
          isAr
            ? 'لا يدعم هذا الجهاز نافذة مشاركة الصور حالياً.'
            : 'Image sharing is not available on this device.'
        );
        return;
      }

      await Sharing.shareAsync(uri, {
        mimeType: 'image/png',
        dialogTitle: data.title,
        UTI: 'public.png',
      });
      await incrementShareCount();
    } catch (err: any) {
      Alert.alert(
        isAr ? 'تعذر تصدير الصورة' : 'Export Failed',
        isAr
          ? `حدث خطأ أثناء إنشاء صورة PNG:\n${err?.message || 'Unknown error'}`
          : `Could not generate PNG:\n${err?.message || 'Unknown error'}`
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: uiColors.sheet, borderColor: uiColors.border }]}>
          <View style={[styles.headerRow, isAr && styles.rowRtl]}>
            <Text style={[styles.headerTitle, { color: uiColors.text }]}>
              {isAr ? 'معاينة تصدير الخط الزمني (PNG)' : 'Timeline PNG Preview'}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={[styles.closeText, { color: uiColors.sub }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Theme toggle for exported card */}
          <View
            style={[
              styles.themeToggle,
              isAr && styles.rowRtl,
              { backgroundColor: uiColors.card, borderColor: uiColors.border },
            ]}
          >
            <TouchableOpacity
              onPress={() => setCardTheme('light')}
              style={[
                styles.themeBtn,
                cardTheme === 'light' && { backgroundColor: uiColors.gold },
              ]}
            >
              <Text
                style={[
                  styles.themeBtnText,
                  { color: cardTheme === 'light' ? '#121A17' : uiColors.text },
                ]}
              >
                {isAr ? 'فاتح (للطباعة والمشاركة)' : 'Light (Print)'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setCardTheme('dark')}
              style={[
                styles.themeBtn,
                cardTheme === 'dark' && { backgroundColor: uiColors.gold },
              ]}
            >
              <Text
                style={[
                  styles.themeBtnText,
                  { color: cardTheme === 'dark' ? '#121A17' : uiColors.text },
                ]}
              >
                {isAr ? 'داكن (زمردي)' : 'Dark (Emerald)'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Scrollable preview container holding the captured card */}
          <ScrollView
            style={styles.previewScroll}
            contentContainerStyle={styles.previewContent}
            showsVerticalScrollIndicator
          >
            <View
              ref={cardRef}
              collapsable={false}
              style={[
                styles.exportCard,
                { backgroundColor: cardColors.bg, borderColor: cardColors.border },
              ]}
            >
              {/* Branded Header */}
              <View style={[styles.cardHeader, { borderBottomColor: cardColors.innerBorder }]}>
                <Text style={[styles.brandEyebrow, { color: cardColors.gold }]}>
                  {isAr ? 'صحيح البخاري • BukhariApp' : 'Sahih al-Bukhari • BukhariApp'}
                </Text>
                <Text style={[styles.cardTitle, { color: cardColors.title }]}>
                  {data.title}
                </Text>
                {!!data.subtitle && (
                  <Text style={[styles.cardSubtitle, { color: cardColors.sub }]}>
                    {data.subtitle}
                  </Text>
                )}
              </View>

              {/* Legend */}
              <View style={[styles.legendRow, isAr && styles.rowRtl]}>
                {data.kind === 'narrator' ? (
                  <>
                    <View style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: '#B45309' }]} />
                      <Text style={[styles.legendText, { color: cardColors.sub }]}>
                        {isAr ? 'شيخه' : 'Teacher'}
                      </Text>
                    </View>
                    <View style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: '#1B5E20' }]} />
                      <Text style={[styles.legendText, { color: cardColors.sub }]}>
                        {isAr ? 'الراوي' : 'Narrator'}
                      </Text>
                    </View>
                    <View style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: '#1D4ED8' }]} />
                      <Text style={[styles.legendText, { color: cardColors.sub }]}>
                        {isAr ? 'تلميذه' : 'Student'}
                      </Text>
                    </View>
                    <View style={styles.legendItem}>
                      <View
                        style={[
                          styles.legendDot,
                          { backgroundColor: '#F59E0B', borderWidth: 1, borderColor: '#B45309' },
                        ]}
                      />
                      <Text style={[styles.legendText, { color: cardColors.sub }]}>
                        {isAr ? 'تقاطع' : 'Overlap'}
                      </Text>
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.legendItem}>
                      <View style={[styles.legendDot, { backgroundColor: '#1B5E20' }]} />
                      <Text style={[styles.legendText, { color: cardColors.sub }]}>
                        {isAr ? 'عمر الراوي' : 'Lifespan'}
                      </Text>
                    </View>
                    <View style={styles.legendItem}>
                      <View
                        style={[
                          styles.legendDot,
                          { backgroundColor: '#F59E0B', borderWidth: 1, borderColor: '#B45309' },
                        ]}
                      />
                      <Text style={[styles.legendText, { color: cardColors.sub }]}>
                        {isAr ? 'تقاطع مع التالي' : 'Chain overlap'}
                      </Text>
                    </View>
                  </>
                )}
              </View>

              {/* Axis (strictly LTR to match left/width percentages) */}
              <View style={styles.axisRow}>
                <Text style={[styles.axisText, { color: cardColors.muted }]}>
                  {fmtHijri(Math.round(data.minY))}
                </Text>
                <Text style={[styles.axisText, { color: cardColors.muted }]}>
                  {fmtHijri(Math.round((data.minY + data.maxY) / 2))}
                </Text>
                <Text style={[styles.axisText, { color: cardColors.muted }]}>
                  {fmtHijri(Math.round(data.maxY))}
                </Text>
              </View>

              {/* Rows */}
              {data.items.map((it) => {
                const barColor =
                  it.role === 'teacher'
                    ? '#B45309'
                    : it.role === 'student'
                    ? '#1D4ED8'
                    : '#1B5E20';
                const hasOv =
                  it.ovStart != null && it.ovEnd != null && it.ovEnd > it.ovStart;
                const dateRange =
                  it.hasDates && it.start != null && it.end != null
                    ? `${it.approx ? '≈ ' : ''}${fmtHijri(it.start)} – ${fmtHijri(it.end)}`
                    : isAr
                    ? 'تواريخ غير متوفرة'
                    : 'Dates unavailable';

                return (
                  <View
                    key={`${it.role}-${it.id}`}
                    style={[
                      styles.itemRow,
                      it.role === 'self' && {
                        backgroundColor: cardColors.selfHighlight,
                        borderRadius: 7,
                        paddingHorizontal: 6,
                        paddingVertical: 5,
                        borderRightWidth: 3,
                        borderRightColor: '#1B5E20',
                      },
                    ]}
                  >
                    <View style={[styles.itemLabelRow, isAr && styles.rowRtl]}>
                      <Text
                        style={[
                          styles.itemName,
                          {
                            color: cardColors.text,
                            fontWeight: it.role === 'self' ? '800' : '700',
                            textAlign: isAr ? 'right' : 'left',
                          },
                        ]}
                      >
                        {it.name}
                      </Text>
                      <View
                        style={[styles.rolePill, { backgroundColor: cardColors.badgeBg }]}
                      >
                        <Text style={[styles.rolePillText, { color: cardColors.gold }]}>
                          {it.roleTag}
                        </Text>
                      </View>
                    </View>

                    {it.hasDates && it.start != null && it.end != null && (
                      <View style={[styles.track, { backgroundColor: cardColors.track }]}>
                        {data.kind === 'narrator' &&
                          data.selfBandStart != null &&
                          data.selfBandEnd != null && (
                            <View
                              style={{
                                position: 'absolute',
                                top: 0,
                                bottom: 0,
                                left: pct(data.selfBandStart) as any,
                                width: wPct(data.selfBandStart, data.selfBandEnd) as any,
                                backgroundColor: cardColors.selfBand,
                              }}
                            />
                          )}
                        <View
                          style={[
                            styles.bar,
                            {
                              left: pct(it.start) as any,
                              width: wPct(it.start, it.end) as any,
                              backgroundColor: barColor,
                              opacity: it.approx ? 0.72 : 1,
                            },
                          ]}
                        />
                        {hasOv && (
                          <View
                            style={{
                              position: 'absolute',
                              top: 0,
                              bottom: 0,
                              left: pct(it.ovStart!) as any,
                              width: wPct(it.ovStart!, it.ovEnd!) as any,
                              backgroundColor: 'rgba(245, 158, 11, 0.7)',
                              borderLeftWidth: 1.5,
                              borderRightWidth: 1.5,
                              borderColor: '#D97706',
                              borderRadius: 3,
                            }}
                          />
                        )}
                      </View>
                    )}

                    <View style={[styles.metaRow, isAr && styles.rowRtl]}>
                      <Text style={[styles.metaText, { color: cardColors.muted }]}>
                        {dateRange}
                      </Text>
                      {!!it.ovLabel && (
                        <Text style={[styles.ovText, { color: '#B45309' }]}>
                          {it.ovLabel}
                        </Text>
                      )}
                    </View>
                  </View>
                );
              })}

              {/* Footer */}
              <View style={[styles.cardFooter, { borderTopColor: cardColors.footerBorder }]}>
                <Text style={[styles.footerNote, { color: cardColors.muted }]}>
                  {isAr
                    ? '≈ تعني أن سنة الميلاد تقديرية (الوفاة − 65 سنة)'
                    : '≈ indicates estimated birth year (death − 65 yrs)'}
                </Text>
                <Text style={[styles.footerBrand, { color: cardColors.gold }]}>
                  BukhariApp
                </Text>
              </View>
            </View>
          </ScrollView>

          <TouchableOpacity
            activeOpacity={0.85}
            disabled={exporting}
            onPress={handleExport}
            style={[styles.exportBtn, { backgroundColor: uiColors.gold }, exporting && { opacity: 0.7 }]}
          >
            {exporting ? (
              <ActivityIndicator color="#121A17" />
            ) : (
              <Text style={styles.exportBtnText}>
                {isAr ? '📤 حفظ أو مشاركة صورة PNG' : '📤 Save or Share PNG'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.68)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    padding: 16,
    paddingBottom: Platform.OS === 'ios' ? 30 : 18,
    maxHeight: '92%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  rowRtl: {
    flexDirection: 'row-reverse',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 18,
    fontWeight: '700',
  },
  themeToggle: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 11,
    padding: 3,
    marginBottom: 12,
  },
  themeBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    alignItems: 'center',
  },
  themeBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  previewScroll: {
    maxHeight: 480,
    marginBottom: 12,
  },
  previewContent: {
    paddingBottom: 6,
  },
  exportCard: {
    borderWidth: 2,
    borderRadius: 14,
    padding: 14,
  },
  cardHeader: {
    borderBottomWidth: 1,
    paddingBottom: 9,
    marginBottom: 9,
    alignItems: 'center',
  },
  brandEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    marginBottom: 3,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    textAlign: 'center',
  },
  cardSubtitle: {
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
    marginTop: 2,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginBottom: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 10,
    fontWeight: '700',
  },
  axisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  axisText: {
    fontSize: 10,
    fontWeight: '700',
  },
  itemRow: {
    marginBottom: 8,
  },
  itemLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  itemName: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
  },
  rolePill: {
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  rolePillText: {
    fontSize: 9,
    fontWeight: '800',
  },
  track: {
    height: 11,
    borderRadius: 5,
    overflow: 'hidden',
    position: 'relative',
    flexDirection: 'row',
  },
  bar: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    borderRadius: 5,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
    gap: 6,
  },
  metaText: {
    fontSize: 10,
    fontWeight: '600',
  },
  ovText: {
    fontSize: 10,
    fontWeight: '700',
  },
  cardFooter: {
    marginTop: 6,
    paddingTop: 7,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  footerNote: {
    fontSize: 9,
    fontWeight: '600',
    flex: 1,
  },
  footerBrand: {
    fontSize: 10,
    fontWeight: '800',
  },
  exportBtn: {
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  exportBtnText: {
    color: '#121A17',
    fontSize: 14,
    fontWeight: '800',
  },
});
