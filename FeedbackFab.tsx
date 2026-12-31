import React, { useEffect, useMemo, useRef, useState } from 'react';
import Constants from 'expo-constants';
import {
  Alert,
  Animated,
  Keyboard,
  Linking,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';

const SUPPORT_EMAIL = 'almasridigital.support@gmail.com';
const getAppVersionLabel = () => {
  const version = Constants.nativeAppVersion ?? Constants.expoConfig?.version ?? 'unknown';
  const build =
    Constants.nativeBuildVersion ??
    (Platform.OS === 'android'
      ? Constants.expoConfig?.android?.versionCode
      : Constants.expoConfig?.ios?.buildNumber);
  return build != null && String(build).length > 0 ? `${version} (${build})` : version;
};

const APP_VERSION = getAppVersionLabel();
const FAB_POS_KEY = '@bukhari_fab_pos_v1';
const INPUT_LANG_KEY = '@bukhari_input_lang_v1';

const EDGE_MARGIN = 12;
const TOP_SAFE_BOUND = 115;
const BOTTOM_BARS_CLEARANCE = 235;

type FeedbackFabProps = {
  hideFab?: boolean;
  externalOpen?: boolean;
  onExternalClose?: () => void;
  isAr: boolean;
  isDark: boolean;
  tab: string;
  showSplash?: boolean;
  hadithId: number;
  hadithChapter?: string | null;
  selectedNarrator?: { id: number; name_ar?: string | null; name_en?: string | null } | null;
  narratorView?: string;
};

type CategoryKey = 'hadith' | 'narrator' | 'bug' | 'suggestion';

const CATEGORIES: { key: CategoryKey; ar: string; en: string }[] = [
  { key: 'hadith', ar: 'ملاحظة نصية / حديث', en: 'Hadith / Text' },
  { key: 'narrator', ar: 'الرواة والأسانيد', en: 'Narrator / Isnad' },
  { key: 'bug', ar: 'مشكلة تقنية', en: 'Bug' },
  { key: 'suggestion', ar: 'اقتراح تحسين', en: 'Suggestion' },
];

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

export default function FeedbackFab({
  hideFab,
  externalOpen,
  onExternalClose,
  isAr,
  isDark,
  tab,
  showSplash,
  hadithId,
  hadithChapter,
  selectedNarrator,
  narratorView,
}: FeedbackFabProps) {
  const { width: winW, height: winH } = useWindowDimensions();

  const [visible, setVisible] = useState(false);
  useEffect(() => { if (externalOpen) setVisible(true); }, [externalOpen]);
  const [category, setCategory] = useState<CategoryKey>('hadith');
  const [message, setMessage] = useState('');
  const [kbHeight, setKbHeight] = useState(0);
  const keyboardVisible = kbHeight > 0;
  const [inputLang, setInputLang] = useState<'ar' | 'en'>('ar');
  const [pillSize, setPillSize] = useState({ w: 96, h: 38 });
  const [side, setSide] = useState<'left' | 'right'>(isAr ? 'left' : 'right');

  const maxY = Math.max(TOP_SAFE_BOUND + 40, winH - BOTTOM_BARS_CLEARANCE);
  const defaultY = clamp(winH - 255, TOP_SAFE_BOUND, maxY);
  const defaultX = isAr ? EDGE_MARGIN : Math.max(EDGE_MARGIN, winW - pillSize.w - EDGE_MARGIN);

  const pan = useRef(new Animated.ValueXY({ x: defaultX, y: defaultY })).current;
  const posRef = useRef({ x: defaultX, y: defaultY });
  const dragStartRef = useRef({ x: defaultX, y: defaultY });
  const hasLoadedPosRef = useRef(false);

  const boundsRef = useRef({ winW, winH, pillW: pillSize.w, pillH: pillSize.h, maxY });
  boundsRef.current = { winW, winH, pillW: pillSize.w, pillH: pillSize.h, maxY };

  const openModalRef = useRef<() => void>(() => {});
  openModalRef.current = () => {
    setCategory(selectedNarrator || tab === 'narrators' ? 'narrator' : 'hadith');
    setVisible(true);
  };

  useEffect(() => {
    if (!visible) return;
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const s1 = Keyboard.addListener(showEvt, (e) => {
      setKbHeight(Math.max(0, Math.round(e.endCoordinates?.height || 0)));
    });
    const s2 = Keyboard.addListener(hideEvt, () => setKbHeight(0));
    return () => {
      s1.remove();
      s2.remove();
    };
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      setKbHeight(0);
      return;
    }
    (async () => {
      try {
        const mod = await import('@react-native-async-storage/async-storage');
        const saved = await mod.default.getItem(INPUT_LANG_KEY);
        if (saved === 'en' || saved === 'ar') setInputLang(saved);
      } catch {}
    })();
  }, [visible]);

  const toggleInputLang = async () => {
    const next: 'ar' | 'en' = inputLang === 'ar' ? 'en' : 'ar';
    setInputLang(next);
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await mod.default.setItem(INPUT_LANG_KEY, next);
    } catch {}
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const mod = await import('@react-native-async-storage/async-storage');
        const raw = await mod.default.getItem(FAB_POS_KEY);
        if (!active || !raw) {
          hasLoadedPosRef.current = true;
          return;
        }
        const saved = JSON.parse(raw) as { side?: 'left' | 'right'; y?: number };
        const s: 'left' | 'right' = saved.side === 'right' ? 'right' : 'left';
        const b = boundsRef.current;
        const targetX = s === 'left' ? EDGE_MARGIN : Math.max(EDGE_MARGIN, b.winW - b.pillW - EDGE_MARGIN);
        const targetY = clamp(typeof saved.y === 'number' ? saved.y : defaultY, TOP_SAFE_BOUND, b.maxY);
        setSide(s);
        posRef.current = { x: targetX, y: targetY };
        pan.setValue({ x: targetX, y: targetY });
      } catch {
      } finally {
        hasLoadedPosRef.current = true;
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hasLoadedPosRef.current) return;
    const targetX =
      side === 'left' ? EDGE_MARGIN : Math.max(EDGE_MARGIN, winW - pillSize.w - EDGE_MARGIN);
    const targetY = clamp(posRef.current.y, TOP_SAFE_BOUND, maxY);
    posRef.current = { x: targetX, y: targetY };
    pan.setValue({ x: targetX, y: targetY });
  }, [side, winW, winH, pillSize.w, maxY]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        pan.stopAnimation((val: { x: number; y: number }) => {
          posRef.current = val;
          dragStartRef.current = { x: val.x, y: val.y };
        });
        dragStartRef.current = { x: posRef.current.x, y: posRef.current.y };
      },
      onPanResponderMove: (_evt, gs) => {
        const b = boundsRef.current;
        const nx = clamp(dragStartRef.current.x + gs.dx, EDGE_MARGIN, Math.max(EDGE_MARGIN, b.winW - b.pillW - EDGE_MARGIN));
        const ny = clamp(dragStartRef.current.y + gs.dy, TOP_SAFE_BOUND, b.maxY);
        posRef.current = { x: nx, y: ny };
        pan.setValue({ x: nx, y: ny });
      },
      onPanResponderRelease: (_evt, gs) => {
        const dist = Math.hypot(gs.dx, gs.dy);
        if (dist < 8) {
          openModalRef.current();
          return;
        }
        const b = boundsRef.current;
        const snapLeft = posRef.current.x + b.pillW / 2 < b.winW / 2;
        const nextSide: 'left' | 'right' = snapLeft ? 'left' : 'right';
        const targetX = snapLeft
          ? EDGE_MARGIN
          : Math.max(EDGE_MARGIN, b.winW - b.pillW - EDGE_MARGIN);
        const targetY = clamp(posRef.current.y, TOP_SAFE_BOUND, b.maxY);

        setSide(nextSide);
        posRef.current = { x: targetX, y: targetY };

        Animated.spring(pan, {
          toValue: { x: targetX, y: targetY },
          useNativeDriver: false,
          bounciness: 5,
        }).start();

        (async () => {
          try {
            const mod = await import('@react-native-async-storage/async-storage');
            await mod.default.setItem(FAB_POS_KEY, JSON.stringify({ side: nextSide, y: targetY }));
          } catch {}
        })();
      },
      onPanResponderTerminate: () => {
        const b = boundsRef.current;
        const snapLeft = posRef.current.x + b.pillW / 2 < b.winW / 2;
        const targetX = snapLeft
          ? EDGE_MARGIN
          : Math.max(EDGE_MARGIN, b.winW - b.pillW - EDGE_MARGIN);
        const targetY = clamp(posRef.current.y, TOP_SAFE_BOUND, b.maxY);
        posRef.current = { x: targetX, y: targetY };
        Animated.spring(pan, {
          toValue: { x: targetX, y: targetY },
          useNativeDriver: false,
          bounciness: 5,
        }).start();
      },
    })
  ).current;

  const pageTag = useMemo(() => {
    if (selectedNarrator) {
      const name = selectedNarrator.name_ar || selectedNarrator.name_en || `#${selectedNarrator.id}`;
      return isAr
        ? `سيرة الراوي: ${name} (#${selectedNarrator.id})`
        : `Narrator: ${name} (#${selectedNarrator.id})`;
    }
    if (tab === 'narrators') {
      if (narratorView === 'chain') {
        return isAr ? `سند حديث رقم #${hadithId}` : `Hadith #${hadithId} Chain`;
      }
      return isAr ? 'قائمة الرواة' : 'All Narrators';
    }
    const ch = hadithChapter ? ` — ${hadithChapter}` : '';
    return isAr ? `حديث رقم #${hadithId}${ch}` : `Hadith #${hadithId}${ch}`;
  }, [isAr, tab, hadithId, hadithChapter, selectedNarrator, narratorView]);

  if (showSplash || (tab !== 'today' && tab !== 'narrators')) {
    return null;
  }

  const inputDir: 'rtl' | 'ltr' = inputLang === 'ar' ? 'rtl' : 'ltr';
  const inputAlign: 'right' | 'left' = inputLang === 'ar' ? 'right' : 'left';

  const colors = isDark
    ? {
        bg: '#131D1A',
        card: '#1A2824',
        border: '#2D473E',
        gold: '#D4A359',
        text: '#F5F1E6',
        sub: '#A8B5AF',
        inputBg: '#0E1614',
      }
    : {
        bg: '#FAF7F0',
        card: '#FFFFFF',
        border: '#DFD5C0',
        gold: '#B68535',
        text: '#1C2420',
        sub: '#5E6B64',
        inputBg: '#F4EFE4',
      };

  const handleSend = async () => {
    Keyboard.dismiss();
    const trimmed = message.trim();
    if (!trimmed) {
      Alert.alert(
        isAr ? 'اكتب رأيك أولاً' : 'Enter your feedback',
        isAr
          ? 'يرجى كتابة الملاحظة أو الوصف قبل الإرسال.'
          : 'Please write a short note before sending.'
      );
      return;
    }

    const catObj = CATEGORIES.find((c) => c.key === category) || CATEGORIES[0];
    const subject = `[BukhariApp Feedback] ${catObj.en} - ${
      selectedNarrator ? `Narrator #${selectedNarrator.id}` : `Hadith #${hadithId}`
    }`;

    const narratorLine = selectedNarrator
      ? `${selectedNarrator.name_ar || selectedNarrator.name_en || ''} (ID: ${selectedNarrator.id})`
      : 'None';

    const body = [
      trimmed,
      '',
      '--- App Context (Do Not Edit) ---',
      `Page: ${pageTag}`,
      `Tab: ${tab}${tab === 'narrators' && narratorView ? ` (${narratorView})` : ''}`,
      `Hadith ID: #${hadithId}`,
      `Chapter: ${hadithChapter || 'N/A'}`,
      `Narrator: ${narratorLine}`,
      `Category: ${catObj.en} (${catObj.ar})`,
      `Platform: ${Platform.OS} ${Platform.Version}`,
      `App Version: ${APP_VERSION}`,
    ].join('\n');

    const mailtoUrl = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;

    try {
      await Linking.openURL(mailtoUrl);
      setMessage('');
      setVisible(false); onExternalClose?.();
    } catch {
      Alert.alert(
        isAr ? 'تطبيق البريد غير مُعد' : 'No Mail App Configured',
        isAr
          ? `يمكنك مشاركة الملاحظة عبر أي تطبيق أو إرسالها إلى:\n${SUPPORT_EMAIL}`
          : `You can share this note via another app or email:\n${SUPPORT_EMAIL}`,
        [
          { text: isAr ? 'إلغاء' : 'Cancel', style: 'cancel' },
          {
            text: isAr ? 'مشاركة النص' : 'Share Note',
            onPress: async () => {
              await Share.share({
                title: subject,
                message: `To: ${SUPPORT_EMAIL}\nSubject: ${subject}\n\n${body}`,
              });
              setMessage('');
              setVisible(false); onExternalClose?.();
            },
          },
        ]
      );
    }
  };

  const iosKbPad = Platform.OS === 'ios' ? kbHeight : 0;
  const maxSheetHeight = Math.max(
    260,
    Math.min(
      Math.round(winH * 0.86),
      Math.round(winH - iosKbPad - (Platform.OS === 'ios' ? 54 : 24))
    )
  );

  return (
    <>
      {!hideFab ? (
      <Animated.View
        {...panResponder.panHandlers}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (Math.abs(width - pillSize.w) > 1 || Math.abs(height - pillSize.h) > 1) {
            setPillSize({ w: width, h: height });
          }
        }}
        accessibilityRole="button"
        accessibilityLabel={isAr ? 'إرسال رأيك — قابل للسحب' : 'Send Feedback — draggable'}
        style={[
          styles.fabWrap,
          { transform: [{ translateX: pan.x }, { translateY: pan.y }] },
        ]}
      >
        <View
          style={[
            styles.fabPill,
            isAr && styles.rowRtl,
            {
              backgroundColor: isDark ? 'rgba(20, 42, 35, 0.94)' : 'rgba(255, 252, 245, 0.96)',
              borderColor: colors.gold,
            },
          ]}
        >
          <Text style={[styles.fabGrip, { color: colors.sub }]}>⋮</Text>
          <Text style={[styles.fabIcon, { color: colors.gold }]}>✎</Text>
          <Text style={[styles.fabLabel, { color: colors.gold }]}>
            {isAr ? 'شارك رأيك' : 'Share your opinion'}
          </Text>
        </View>
      </Animated.View>
      ) : null}

      <Modal
        visible={visible}
        transparent
        animationType="slide"
        onRequestClose={() => setVisible(false)}
      >
        <View style={[styles.backdrop, { paddingBottom: iosKbPad }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => Keyboard.dismiss()}
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.bg,
                borderColor: colors.border,
                paddingBottom: keyboardVisible ? 0 : Platform.OS === 'ios' ? 32 : 20,
                maxHeight: maxSheetHeight,
              },
            ]}
          >
            <View style={[styles.headerRow, isAr && styles.rowRtl]}>
              <Text style={[styles.title, { color: colors.text }]}>
                {isAr ? 'إرسال رأيك أو تصحيح' : 'Send Feedback'}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  Keyboard.dismiss();
                  setVisible(false); onExternalClose?.();
                }}
                style={styles.closeBtn}
              >
                <Text style={[styles.closeText, { color: colors.sub }]}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              style={{ flexShrink: 1 }}
            >
              <View
                style={[
                  styles.contextPill,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <Text style={[styles.contextLabel, { color: colors.gold }, isAr && styles.rtl]}>
                  {isAr ? 'الصفحة الحالية (تُرفق تلقائياً):' : 'Tagged Page (auto-attached):'}
                </Text>
                <Text
                  numberOfLines={2}
                  style={[styles.contextValue, { color: colors.text }, isAr && styles.rtl]}
                >
                  {pageTag}
                </Text>
              </View>

              <View style={[styles.chipsRow, isAr && styles.rowRtl]}>
                {CATEGORIES.map((c) => {
                  const active = category === c.key;
                  return (
                    <TouchableOpacity
                      key={c.key}
                      onPress={() => setCategory(c.key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.gold : colors.card,
                          borderColor: active ? colors.gold : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: active ? '#121A17' : colors.text },
                        ]}
                      >
                        {isAr ? c.ar : c.en}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TextInput
                multiline
                value={message}
                onChangeText={setMessage}
                placeholder={
                  inputLang === 'ar'
                    ? 'اكتب رأيك حول الحديث أو الراوي أو التطبيق...'
                    : 'Write your note, correction, or suggestion...'
                }
                placeholderTextColor={colors.sub}
                textAlign={inputAlign}
                textAlignVertical="top"
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.inputBg,
                    borderColor: colors.border,
                    color: colors.text,
                    writingDirection: inputDir,
                  },
                ]}
              />

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleSend}
                style={[styles.sendBtn, { backgroundColor: colors.gold }]}
              >
                <Text style={styles.sendBtnText}>
                  {isAr ? 'إرسال عبر البريد الإلكتروني' : 'Send via Email'}
                </Text>
              </TouchableOpacity>
            </ScrollView>

            {keyboardVisible && (
              <View
                style={[
                  styles.kbToolbar,
                  isAr && styles.rowRtl,
                  { backgroundColor: colors.card, borderTopColor: colors.border },
                ]}
              >
                <TouchableOpacity
                  onPress={toggleInputLang}
                  style={[
                    styles.kbLangBtn,
                    { backgroundColor: colors.inputBg, borderColor: colors.border },
                  ]}
                >
                  <Text style={[styles.kbLangText, { color: colors.text }]}>
                    {inputLang === 'ar' ? 'ع ⇄ EN' : 'EN ⇄ ع'}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => Keyboard.dismiss()}
                  style={[styles.kbDoneBtn, { backgroundColor: colors.gold }]}
                >
                  <Text style={styles.kbDoneText}>
                    {isAr ? '⌄ إخفاء لوحة المفاتيح' : '⌄ Hide Keyboard'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fabWrap: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 100,
    elevation: 8,
  },
  fabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOpacity: 0.28,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  fabGrip: {
    fontSize: 13,
    fontWeight: '700',
    opacity: 0.65,
  },
  fabIcon: {
    fontSize: 13,
    fontWeight: '800',
  },
  fabLabel: {
    fontSize: 12,
    fontWeight: '800',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    padding: 18,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  rowRtl: {
    flexDirection: 'row-reverse',
  },
  rtl: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 18,
    fontWeight: '700',
  },
  contextPill: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 12,
  },
  contextLabel: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 2,
  },
  contextValue: {
    fontSize: 13,
    fontWeight: '600',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 6,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    minHeight: 105,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    marginBottom: 12,
  },
  sendBtn: {
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 6,
  },
  sendBtnText: {
    color: '#121A17',
    fontSize: 15,
    fontWeight: '800',
  },
  kbToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    marginHorizontal: -18,
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  kbLangBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  kbLangText: {
    fontSize: 12,
    fontWeight: '800',
  },
  kbDoneBtn: {
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  kbDoneText: {
    color: '#121A17',
    fontSize: 12.5,
    fontWeight: '800',
  },
});
