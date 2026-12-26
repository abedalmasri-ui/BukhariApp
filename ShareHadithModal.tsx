import React, { useMemo, useState } from 'react';
import {
  Alert,
  Modal,
  Platform,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';

// Replace with your permanent numeric Apple App ID once created in App Store Connect.
const APP_STORE_URL = 'https://apps.apple.com/app/id6851568201';
// Fill this in once Google Play goes live; it will automatically appear alongside iOS.
const PLAY_STORE_URL = '';

const SHARE_COUNT_KEY = '@bukhari_share_count_v1';

export type ShareableHadith = {
  id: number;
  id_in_book: number;
  chapter_id: number;
  chapter_ar?: string;
  chapter_en?: string;
  sanad_ar?: string;
  matn_ar?: string;
  arabic_full?: string;
  english_narrator?: string;
  english_text?: string;
};

type ShareHadithModalProps = {
  visible: boolean;
  onClose: () => void;
  hadith: ShareableHadith | null;
  isAr: boolean;
  isDark: boolean;
};

async function incrementShareCount() {
  try {
    const mod = await import('@react-native-async-storage/async-storage');
    const raw = await mod.default.getItem(SHARE_COUNT_KEY);
    const current = raw ? parseInt(raw, 10) : 0;
    const next = Number.isFinite(current) && current >= 0 ? current + 1 : 1;
    await mod.default.setItem(SHARE_COUNT_KEY, String(next));
  } catch {
    // Non-critical metric; ignore storage errors
  }
}

export default function ShareHadithModal({
  visible,
  onClose,
  hadith,
  isAr,
  isDark,
}: ShareHadithModalProps) {
  const [mode, setMode] = useState<'matn' | 'full'>('matn');
  const [includeLink, setIncludeLink] = useState(true);
  const [copied, setCopied] = useState(false);

  const hasSeparateSanad = isAr
    ? Boolean(hadith?.sanad_ar && hadith.sanad_ar.trim().length > 0)
    : Boolean(hadith?.english_narrator && hadith.english_narrator.trim().length > 0);

  const formattedText = useMemo(() => {
    if (!hadith) return '';

    let body = '';
    if (isAr) {
      const matn = (hadith.matn_ar || hadith.arabic_full || '').trim();
      const sanad = (hadith.sanad_ar || '').trim();
      if (mode === 'full' && sanad && hadith.matn_ar) {
        body = `${sanad}\n${matn}`;
      } else if (mode === 'full' && hadith.arabic_full) {
        body = hadith.arabic_full.trim();
      } else {
        body = matn;
      }
    } else {
      const matnEn = (hadith.english_text || '').trim();
      const narratorEn = (hadith.english_narrator || '').trim();
      body = mode === 'full' && narratorEn ? `${narratorEn}\n\n${matnEn}` : matnEn;
    }

    const chapterLabel = isAr ? hadith.chapter_ar?.trim() : hadith.chapter_en?.trim();
    const citationParts = isAr
      ? ['صحيح البخاري', chapterLabel, `حديث رقم ${hadith.id_in_book}`]
      : ['Sahih al-Bukhari', chapterLabel, `Hadith #${hadith.id_in_book}`];

    const lines = [body, '', `— ${citationParts.filter(Boolean).join(' | ')}`];

    if (includeLink && (APP_STORE_URL || PLAY_STORE_URL)) {
      lines.push('');
      if (APP_STORE_URL && PLAY_STORE_URL) {
        lines.push(isAr ? '📲 عبر تطبيق صحيح البخاري (BukhariApp):' : '📲 Via BukhariApp:');
        lines.push(`iOS: ${APP_STORE_URL}`);
        lines.push(`Android: ${PLAY_STORE_URL}`);
      } else {
        const singleUrl = APP_STORE_URL || PLAY_STORE_URL;
        lines.push(
          isAr
            ? `📲 عبر تطبيق صحيح البخاري (BukhariApp):\n${singleUrl}`
            : `📲 Via BukhariApp:\n${singleUrl}`
        );
      }
    }

    return lines.join('\n');
  }, [hadith, isAr, mode, includeLink]);

  if (!visible || !hadith) return null;

  const colors = isDark
    ? {
        bg: '#131D1A',
        card: '#1A2824',
        border: '#2D473E',
        gold: '#D4A359',
        text: '#F5F1E6',
        sub: '#A8B5AF',
        previewBg: '#0E1614',
      }
    : {
        bg: '#FAF7F0',
        card: '#FFFFFF',
        border: '#DFD5C0',
        gold: '#B68535',
        text: '#1C2420',
        sub: '#5E6B64',
        previewBg: '#F4EFE4',
      };

  const handleCopy = async () => {
    try {
      await Clipboard.setStringAsync(formattedText);
      await incrementShareCount();
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      Alert.alert(
        isAr ? 'تعذر النسخ' : 'Copy Failed',
        isAr ? 'يرجى استخدام زر المشاركة كبديل.' : 'Please use the Share button instead.'
      );
    }
  };

  const handleShare = async () => {
    try {
      const title = isAr
        ? `صحيح البخاري - حديث رقم ${hadith.id_in_book}`
        : `Sahih al-Bukhari - Hadith #${hadith.id_in_book}`;
      await Share.share({ title, message: formattedText });
      await incrementShareCount();
    } catch {
      // User dismissed or platform share unavailable
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={[styles.sheet, { backgroundColor: colors.bg, borderColor: colors.border }]}>
          <View style={[styles.headerRow, isAr && styles.rowRtl]}>
            <Text style={[styles.title, { color: colors.text }]}>
              {isAr ? `مشاركة حديث رقم ${hadith.id_in_book}` : `Share Hadith #${hadith.id_in_book}`}
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Text style={[styles.closeText, { color: colors.sub }]}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Matn Only vs Sanad + Matn */}
          <View
            style={[
              styles.segmented,
              isAr && styles.rowRtl,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <TouchableOpacity
              onPress={() => setMode('matn')}
              style={[styles.segBtn, mode === 'matn' && { backgroundColor: colors.gold }]}
            >
              <Text
                style={[
                  styles.segText,
                  { color: mode === 'matn' ? '#121A17' : colors.text },
                ]}
              >
                {isAr ? 'المتن فقط' : 'Matn Only'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              disabled={!hasSeparateSanad}
              onPress={() => setMode('full')}
              style={[
                styles.segBtn,
                mode === 'full' && { backgroundColor: colors.gold },
                !hasSeparateSanad && { opacity: 0.45 },
              ]}
            >
              <Text
                style={[
                  styles.segText,
                  { color: mode === 'full' ? '#121A17' : colors.text },
                ]}
              >
                {isAr ? 'السند والمتن' : 'Narrator & Matn'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Optional App Link Toggle */}
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => setIncludeLink((v) => !v)}
            style={[styles.toggleRow, isAr && styles.rowRtl]}
          >
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: colors.gold,
                  backgroundColor: includeLink ? colors.gold : 'transparent',
                },
              ]}
            >
              {includeLink && <Text style={styles.checkMark}>✓</Text>}
            </View>
            <Text style={[styles.toggleText, { color: colors.sub }, isAr && styles.rtl]}>
              {isAr ? 'إرفاق رابط تحميل التطبيق مع المشاركة' : 'Include BukhariApp download link'}
            </Text>
          </TouchableOpacity>

          {/* Live Preview */}
          <ScrollView
            style={[
              styles.previewBox,
              { backgroundColor: colors.previewBg, borderColor: colors.border },
            ]}
            showsVerticalScrollIndicator
          >
            <Text
              selectable
              style={[styles.previewText, { color: colors.text }, isAr && styles.rtl]}
            >
              {formattedText}
            </Text>
          </ScrollView>

          {/* Actions */}
          <View style={[styles.actionsRow, isAr && styles.rowRtl]}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleCopy}
              style={[
                styles.actionBtn,
                {
                  backgroundColor: copied ? '#2E7D5B' : colors.card,
                  borderColor: copied ? '#2E7D5B' : colors.gold,
                  borderWidth: 1.5,
                },
              ]}
            >
              <Text
                style={[
                  styles.actionText,
                  { color: copied ? '#FFFFFF' : colors.gold },
                ]}
              >
                {copied
                  ? isAr
                    ? '✓ تم النسخ'
                    : '✓ Copied'
                  : isAr
                  ? '📋 نسخ النص'
                  : '📋 Copy Text'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleShare}
              style={[styles.actionBtn, { backgroundColor: colors.gold }]}
            >
              <Text style={[styles.actionText, { color: '#121A17' }]}>
                {isAr ? '📤 مشاركة الآن' : '📤 Share Now'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.58)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    padding: 18,
    paddingBottom: Platform.OS === 'ios' ? 32 : 20,
    maxHeight: '82%',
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
    fontWeight: '800',
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 18,
    fontWeight: '700',
  },
  segmented: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: 12,
    padding: 3,
    marginBottom: 12,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  segText: {
    fontSize: 13,
    fontWeight: '800',
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    color: '#121A17',
    fontSize: 12,
    fontWeight: '900',
    lineHeight: 14,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '600',
    flex: 1,
  },
  previewBox: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    maxHeight: 230,
    marginBottom: 14,
  },
  previewText: {
    fontSize: 14,
    lineHeight: 23,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '800',
  },
});
