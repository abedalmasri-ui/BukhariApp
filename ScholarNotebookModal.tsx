import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  Modal,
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
import * as Clipboard from 'expo-clipboard';

const INPUT_LANG_KEY = '@bukhari_input_lang_v1';

export type BookmarkEntry = {
  id: number;
  chapter: string;
  snippet: string;
  note?: string;
  tags?: string[];
  savedAt?: number;
  updatedAt?: number;
};

export type ActiveHadithSummary = {
  id: number;
  chapter: string;
  snippet: string;
};

type PresetTag = {
  key: string;
  ar: string;
  en: string;
};

const PRESET_TAGS: PresetTag[] = [
  { key: 'fiqh', ar: 'فقه', en: 'Fiqh' },
  { key: 'aqeedah', ar: 'عقيدة', en: 'Aqeedah' },
  { key: 'akhlaq', ar: 'أخلاق', en: 'Manners' },
  { key: 'dua', ar: 'دعاء', en: "Du'a" },
  { key: 'seerah', ar: 'سيرة', en: 'Seerah' },
  { key: 'review', ar: 'للمراجعة', en: 'To Review' },
];

const PRESET_MAP = new Map<string, PresetTag>(PRESET_TAGS.map((t) => [t.key, t]));

export function normalizeBookmarks(raw: unknown): BookmarkEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<number>();
  const out: BookmarkEntry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = Number(obj.id);
    if (!Number.isFinite(id) || id <= 0 || seen.has(id)) continue;
    seen.add(id);
    const tags = Array.isArray(obj.tags)
      ? Array.from(
          new Set(
            obj.tags
              .map((t) => String(t ?? '').trim())
              .filter(Boolean)
          )
        )
      : [];
    out.push({
      id,
      chapter: typeof obj.chapter === 'string' ? obj.chapter : '',
      snippet: typeof obj.snippet === 'string' ? obj.snippet : '',
      note: typeof obj.note === 'string' ? obj.note : '',
      tags,
      savedAt: typeof obj.savedAt === 'number' ? obj.savedAt : undefined,
      updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : undefined,
    });
  }
  return out;
}

const TASHKEEL_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

function normalizeSearch(s: string): string {
  return (s || '')
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(TASHKEEL_RE, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .toLowerCase()
    .trim();
}

function formatDateYMD(ts?: number): string {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function tagLabel(key: string, isAr: boolean): string {
  const preset = PRESET_MAP.get(key);
  if (preset) return isAr ? preset.ar : preset.en;
  return key;
}

type Props = {
  visible: boolean;
  onClose: () => void;
  bookmarks: BookmarkEntry[];
  activeHadith: ActiveHadithSummary | null;
  initialEditId: number | null;
  onClearInitialEdit: () => void;
  onSaveEntry: (entry: BookmarkEntry) => Promise<void>;
  onDeleteEntry: (id: number) => Promise<void>;
  onJumpToHadith: (id: number) => void;
  isAr: boolean;
  isDark: boolean;
};

export default function ScholarNotebookModal({
  visible,
  onClose,
  bookmarks,
  activeHadith,
  initialEditId,
  onClearInitialEdit,
  onSaveEntry,
  onDeleteEntry,
  onJumpToHadith,
  isAr,
  isDark,
}: Props) {
  const [search, setSearch] = useState('');
  const [filterKey, setFilterKey] = useState<string>('all');
  const [editing, setEditing] = useState<BookmarkEntry | null>(null);
  const [draftNote, setDraftNote] = useState('');
  const [draftTags, setDraftTags] = useState<string[]>([]);
  const [customTag, setCustomTag] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const { height: winH } = useWindowDimensions();
  const [kbHeight, setKbHeight] = useState(0);
  const keyboardVisible = kbHeight > 0;
  const [inputLang, setInputLang] = useState<'ar' | 'en'>('ar');

  const bookmarksRef = useRef(bookmarks);
  bookmarksRef.current = bookmarks;
  const activeHadithRef = useRef(activeHadith);
  activeHadithRef.current = activeHadith;
  const clearInitialEditRef = useRef(onClearInitialEdit);
  clearInitialEditRef.current = onClearInitialEdit;

  const openEditor = (entry: BookmarkEntry) => {
    setEditing(entry);
    setDraftNote(entry.note || '');
    setDraftTags(Array.isArray(entry.tags) ? [...entry.tags] : []);
    setCustomTag('');
  };

  useEffect(() => {
    if (!visible) return;
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const s1 = Keyboard.addListener(showEvt, (e) => {
      const h = Math.max(0, Math.round(e.endCoordinates?.height || 0));
      setKbHeight(h);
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
      setEditing(null);
      setCustomTag('');
      return;
    }
    let mounted = true;
    (async () => {
      try {
        const mod = await import('@react-native-async-storage/async-storage');
        const saved = await mod.default.getItem(INPUT_LANG_KEY);
        if (mounted && (saved === 'en' || saved === 'ar')) {
          setInputLang((cur) => (cur === saved ? cur : saved));
        }
      } catch {}
    })();
    return () => {
      mounted = false;
    };
  }, [visible]);

  useEffect(() => {
    if (!visible || initialEditId == null) return;
    const existing = bookmarksRef.current.find((b) => b.id === initialEditId);
    const active = activeHadithRef.current;
    if (existing) {
      openEditor(existing);
    } else if (active && active.id === initialEditId) {
      openEditor({
        id: active.id,
        chapter: active.chapter,
        snippet: active.snippet,
        note: '',
        tags: [],
      });
    }
    clearInitialEditRef.current();
  }, [visible, initialEditId]);

  const toggleInputLang = async () => {
    const next: 'ar' | 'en' = inputLang === 'ar' ? 'en' : 'ar';
    setInputLang(next);
    try {
      const mod = await import('@react-native-async-storage/async-storage');
      await mod.default.setItem(INPUT_LANG_KEY, next);
    } catch {}
  };

  const inputDir: 'rtl' | 'ltr' = inputLang === 'ar' ? 'rtl' : 'ltr';
  const inputAlign: 'right' | 'left' = inputLang === 'ar' ? 'right' : 'left';

  const colors = isDark
    ? {
        bg: '#131D1A',
        card: '#1A2824',
        inputBg: '#0E1614',
        border: '#2D473E',
        gold: '#D4A359',
        text: '#F5F1E6',
        sub: '#A8B5AF',
        tagBg: '#12211C',
        danger: '#EF6B6B',
        ok: '#2E7D5B',
      }
    : {
        bg: '#FAF7F0',
        card: '#FFFFFF',
        inputBg: '#F4EFE4',
        border: '#DFD5C0',
        gold: '#B68535',
        text: '#1C2420',
        sub: '#5E6B64',
        tagBg: '#F2EBDC',
        danger: '#C63D3D',
        ok: '#2E7D5B',
      };

  const notedCount = useMemo(
    () => bookmarks.filter((b) => (b.note || '').trim().length > 0).length,
    [bookmarks]
  );

  const usedCustomTags = useMemo(() => {
    const s = new Set<string>();
    for (const b of bookmarks) {
      for (const t of b.tags || []) {
        if (!PRESET_MAP.has(t)) s.add(t);
      }
    }
    return Array.from(s);
  }, [bookmarks]);

  const filterChips = useMemo(() => {
    const list: { key: string; label: string; count: number }[] = [
      { key: 'all', label: isAr ? 'الكل' : 'All', count: bookmarks.length },
      { key: 'has_note', label: isAr ? '📝 بها ملاحظة' : '📝 Noted', count: notedCount },
    ];
    for (const pt of PRESET_TAGS) {
      const cnt = bookmarks.filter((b) => (b.tags || []).includes(pt.key)).length;
      if (cnt > 0 || filterKey === pt.key) {
        list.push({ key: pt.key, label: isAr ? pt.ar : pt.en, count: cnt });
      }
    }
    for (const ct of usedCustomTags) {
      const cnt = bookmarks.filter((b) => (b.tags || []).includes(ct)).length;
      if (cnt > 0 || filterKey === ct) {
        list.push({ key: ct, label: `#${ct}`, count: cnt });
      }
    }
    return list;
  }, [bookmarks, notedCount, usedCustomTags, filterKey, isAr]);

  const filtered = useMemo(() => {
    const q = normalizeSearch(search);
    return bookmarks.filter((b) => {
      if (filterKey === 'has_note' && !(b.note || '').trim()) return false;
      if (
        filterKey !== 'all' &&
        filterKey !== 'has_note' &&
        !(b.tags || []).includes(filterKey)
      ) {
        return false;
      }
      if (!q) return true;
      const haystack = normalizeSearch(
        [
          String(b.id),
          b.chapter,
          b.snippet,
          b.note || '',
          ...(b.tags || []).map((t) => `${t} ${tagLabel(t, true)} ${tagLabel(t, false)}`),
        ].join(' ')
      );
      return haystack.includes(q);
    });
  }, [bookmarks, filterKey, search]);

  const activeEntry = useMemo(
    () => (activeHadith ? bookmarks.find((b) => b.id === activeHadith.id) || null : null),
    [bookmarks, activeHadith]
  );

  const toggleDraftTag = (tag: string) => {
    setDraftTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const addCustomTag = () => {
    const cleaned = customTag.trim().replace(/^#+/, '');
    if (!cleaned) return;
    if (!draftTags.includes(cleaned)) {
      setDraftTags((prev) => [...prev, cleaned]);
    }
    setCustomTag('');
  };

  const handleSave = async () => {
    if (!editing) return;
    Keyboard.dismiss();
    const now = Date.now();
    const pendingTag = customTag.trim().replace(/^#+/, '');
    const finalTags =
      pendingTag && !draftTags.includes(pendingTag)
        ? [...draftTags, pendingTag]
        : draftTags;
    const existing = bookmarks.find((b) => b.id === editing.id);
    await onSaveEntry({
      id: editing.id,
      chapter: editing.chapter,
      snippet: editing.snippet,
      note: draftNote.trim(),
      tags: finalTags,
      savedAt: existing?.savedAt || editing.savedAt || now,
      updatedAt: now,
    });
    setEditing(null);
    setCustomTag('');
  };

  const confirmDelete = (entry: BookmarkEntry) => {
    Keyboard.dismiss();
    const hasMeta =
      Boolean((entry.note || '').trim()) || Boolean(entry.tags && entry.tags.length > 0);
    if (!hasMeta) {
      onDeleteEntry(entry.id);
      if (editing?.id === entry.id) setEditing(null);
      return;
    }
    Alert.alert(
      isAr ? `حذف حديث #${entry.id}؟` : `Remove Hadith #${entry.id}?`,
      isAr
        ? 'سيتم حذف الملاحظة والوسوم المرتبطة بهذا الحديث نهائياً.'
        : 'The personal note and tags attached to this hadith will also be deleted.',
      [
        { text: isAr ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isAr ? 'حذف' : 'Delete',
          style: 'destructive',
          onPress: async () => {
            await onDeleteEntry(entry.id);
            if (editing?.id === entry.id) setEditing(null);
          },
        },
      ]
    );
  };

  const formatEntryText = (b: BookmarkEntry): string => {
    const head = isAr
      ? `### صحيح البخاري — حديث رقم ${b.id}${b.chapter ? ` (${b.chapter})` : ''}`
      : `### Sahih al-Bukhari — Hadith #${b.id}${b.chapter ? ` (${b.chapter})` : ''}`;
    const lines = [head];
    if (b.snippet) lines.push(`> ${b.snippet.trim()}`);
    if (b.tags && b.tags.length > 0) {
      lines.push(
        (isAr ? 'الوسوم: ' : 'Tags: ') +
          b.tags.map((t) => `#${tagLabel(t, isAr)}`).join(' ')
      );
    }
    if ((b.note || '').trim()) {
      lines.push(isAr ? `\nملاحظتي:\n${b.note!.trim()}` : `\nMy Note:\n${b.note!.trim()}`);
    }
    const dt = formatDateYMD(b.updatedAt || b.savedAt);
    if (dt) lines.push(isAr ? `التاريخ: ${dt}` : `Date: ${dt}`);
    return lines.join('\n');
  };

  const flashCopied = (key: string) => {
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1600);
  };

  const shareSingle = async (b: BookmarkEntry) => {
    try {
      await Share.share({
        title: isAr ? `ملاحظة حديث #${b.id}` : `Hadith #${b.id} Note`,
        message: formatEntryText(b),
      });
    } catch {}
  };

  const buildExportMarkdown = (): string => {
    const source = filtered.length > 0 ? filtered : bookmarks;
    const today = formatDateYMD(Date.now());
    const header = isAr
      ? `# دفتر الباحث — صحيح البخاري (BukhariApp)\nعدد المحفوظات: ${source.length} | التصدير: ${today}\n`
      : `# Scholar Notebook — Sahih al-Bukhari (BukhariApp)\nEntries: ${source.length} | Exported: ${today}\n`;
    return [header, ...source.map((b) => formatEntryText(b))].join('\n\n---\n\n');
  };

  const handleExport = () => {
    if (bookmarks.length === 0) return;
    Keyboard.dismiss();
    const md = buildExportMarkdown();
    const isFiltered = filtered.length !== bookmarks.length;
    Alert.alert(
      isAr ? 'تصدير الدفتر' : 'Export Notebook',
      isAr
        ? isFiltered
          ? `سيتم تصدير ${filtered.length} عنصر(اً) مطابقاً للتصفية الحالية بصيغة Markdown.`
          : `سيتم تصدير جميع المحفوظات (${bookmarks.length}) بصيغة Markdown.`
        : isFiltered
        ? `Export the ${filtered.length} filtered entries as Markdown text.`
        : `Export all ${bookmarks.length} entries as Markdown text.`,
      [
        { text: isAr ? 'إلغاء' : 'Cancel', style: 'cancel' },
        {
          text: isAr ? 'نسخ الكل' : 'Copy All',
          onPress: async () => {
            await Clipboard.setStringAsync(md);
            flashCopied('all');
          },
        },
        {
          text: isAr ? 'مشاركة / حفظ' : 'Share / Save',
          onPress: async () => {
            try {
              await Share.share({
                title: isAr ? 'دفتر الباحث - صحيح البخاري' : 'BukhariApp Scholar Notebook',
                message: md,
              });
            } catch {}
          },
        },
      ]
    );
  };

  if (!visible) return null;

  const isEditingSaved = editing ? bookmarks.some((b) => b.id === editing.id) : false;

  const iosKbPad = Platform.OS === 'ios' ? kbHeight : 0;
  const maxSheetHeight = Math.max(
    260,
    Math.min(
      Math.round(winH * 0.88),
      Math.round(winH - iosKbPad - (Platform.OS === 'ios' ? 54 : 24))
    )
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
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
              paddingBottom: keyboardVisible ? 0 : Platform.OS === 'ios' ? 30 : 18,
              maxHeight: maxSheetHeight,
            },
          ]}
        >
          {/* Header */}
          <View style={[styles.headerRow, isAr && styles.rowRtl]}>
            {editing ? (
              <TouchableOpacity
                onPress={() => {
                  Keyboard.dismiss();
                  setEditing(null);
                }}
                style={styles.backBtn}
              >
                <Text style={[styles.backText, { color: colors.gold }]}>
                  {isAr ? '→ رجوع للدفتر' : '← Notebook'}
                </Text>
              </TouchableOpacity>
            ) : (
              <View style={{ flex: 1 }}>
                <Text style={[styles.title, { color: colors.text }, isAr && styles.rtl]}>
                  {isAr
                    ? `دفتر الباحث (${bookmarks.length})`
                    : `Scholar Notebook (${bookmarks.length})`}
                </Text>
                <Text style={[styles.subtitle, { color: colors.sub }, isAr && styles.rtl]}>
                  {isAr
                    ? `${notedCount} حديث بملاحظة شخصية`
                    : `${notedCount} with personal notes`}
                </Text>
              </View>
            )}

            <View style={[styles.headerActions, isAr && styles.rowRtl]}>
              {!editing && bookmarks.length > 0 && (
                <TouchableOpacity
                  onPress={handleExport}
                  style={[
                    styles.exportBtn,
                    {
                      borderColor: copiedKey === 'all' ? colors.ok : colors.gold,
                      backgroundColor: copiedKey === 'all' ? colors.ok : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.exportBtnText,
                      { color: copiedKey === 'all' ? '#FFFFFF' : colors.gold },
                    ]}
                  >
                    {copiedKey === 'all'
                      ? isAr
                        ? '✓ تم النسخ'
                        : '✓ Copied'
                      : isAr
                      ? '⬇ تصدير'
                      : '⬇ Export'}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={() => {
                  Keyboard.dismiss();
                  onClose();
                }}
                style={styles.closeBtn}
              >
                <Text style={[styles.closeText, { color: colors.sub }]}>✕</Text>
              </TouchableOpacity>
            </View>
          </View>

          {editing ? (
            /* ===== NOTE & TAG EDITOR VIEW ===== */
            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              style={{ flexShrink: 1 }}
            >
              <View
                style={[
                  styles.editorRefCard,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
              >
                <View style={[styles.metaRow, isAr && styles.rowRtl]}>
                  <Text style={[styles.hidBadge, { color: colors.gold }]}>
                    {isAr ? `حديث رقم ${editing.id}` : `Hadith #${editing.id}`}
                  </Text>
                  {!!editing.chapter && (
                    <Text
                      numberOfLines={1}
                      style={[styles.chapterText, { color: colors.sub }]}
                    >
                      {editing.chapter}
                    </Text>
                  )}
                </View>
                {!!editing.snippet && (
                  <Text
                    numberOfLines={3}
                    style={[styles.snippetText, { color: colors.text }, isAr && styles.rtl]}
                  >
                    {editing.snippet}
                  </Text>
                )}
              </View>

              <Text style={[styles.sectionLabel, { color: colors.gold }, isAr && styles.rtl]}>
                {isAr ? 'الوسوم الدراسية' : 'Study Tags'}
              </Text>
              <View style={[styles.tagsWrap, isAr && styles.rowRtl]}>
                {PRESET_TAGS.map((pt) => {
                  const active = draftTags.includes(pt.key);
                  return (
                    <TouchableOpacity
                      key={pt.key}
                      onPress={() => toggleDraftTag(pt.key)}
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
                        {isAr ? pt.ar : pt.en}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
                {draftTags
                  .filter((t) => !PRESET_MAP.has(t))
                  .map((ct) => (
                    <TouchableOpacity
                      key={`custom-${ct}`}
                      onPress={() => toggleDraftTag(ct)}
                      style={[
                        styles.chip,
                        { backgroundColor: colors.gold, borderColor: colors.gold },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: '#121A17' }]}>
                        {`#${ct} ✕`}
                      </Text>
                    </TouchableOpacity>
                  ))}
              </View>

              <View style={[styles.customTagRow, isAr && styles.rowRtl]}>
                <TextInput
                  value={customTag}
                  onChangeText={setCustomTag}
                  onSubmitEditing={addCustomTag}
                  returnKeyType="done"
                  placeholder={inputLang === 'ar' ? 'إضافة وسم مخصص...' : 'Add custom tag...'}
                  placeholderTextColor={colors.sub}
                  textAlign={inputAlign}
                  style={[
                    styles.customTagInput,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.border,
                      color: colors.text,
                      writingDirection: inputDir,
                    },
                  ]}
                />
                <TouchableOpacity
                  onPress={addCustomTag}
                  style={[styles.addTagBtn, { borderColor: colors.gold, backgroundColor: colors.card }]}
                >
                  <Text style={[styles.addTagText, { color: colors.gold }]}>
                    {isAr ? '+ إضافة' : '+ Add'}
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.sectionLabel, { color: colors.gold }, isAr && styles.rtl]}>
                {isAr ? 'ملاحظتك أو فائدتك العلمية' : 'Your Personal Reflection / Note'}
              </Text>
              <TextInput
                multiline
                value={draftNote}
                onChangeText={setDraftNote}
                placeholder={
                  inputLang === 'ar'
                    ? 'سجّل الفائدة، شرح غريب، ربطاً بحديث آخر، أو سؤالاً للمراجعة...'
                    : 'Write key takeaways, fiqh notes, cross-references, or follow-up questions...'
                }
                placeholderTextColor={colors.sub}
                textAlign={inputAlign}
                textAlignVertical="top"
                style={[
                  styles.noteInput,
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
                onPress={handleSave}
                style={[styles.primaryBtn, { backgroundColor: colors.gold }]}
              >
                <Text style={styles.primaryBtnText}>
                  {isAr ? 'حفظ في الدفتر' : 'Save to Notebook'}
                </Text>
              </TouchableOpacity>

              {isEditingSaved && (
                <TouchableOpacity
                  onPress={() => confirmDelete(editing)}
                  style={[styles.deleteLinkBtn, { borderColor: colors.danger }]}
                >
                  <Text style={[styles.deleteLinkText, { color: colors.danger }]}>
                    {isAr ? 'حذف الحديث من المحفوظات والدفتر' : 'Remove from Bookmarks & Notebook'}
                  </Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          ) : (
            /* ===== NOTEBOOK LIST VIEW ===== */
            <>
              {activeHadith && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() =>
                    openEditor(
                      activeEntry || {
                        id: activeHadith.id,
                        chapter: activeHadith.chapter,
                        snippet: activeHadith.snippet,
                        note: '',
                        tags: [],
                      }
                    )
                  }
                  style={[
                    styles.quickCard,
                    isAr && styles.rowRtl,
                    { backgroundColor: colors.card, borderColor: colors.gold },
                  ]}
                >
                  <Text style={styles.quickIcon}>
                    {activeEntry && (activeEntry.note || '').trim() ? '✎' : '＋'}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.quickTitle, { color: colors.gold }, isAr && styles.rtl]}>
                      {activeEntry
                        ? (activeEntry.note || '').trim()
                          ? isAr
                            ? `تعديل ملاحظة حديث #${activeHadith.id}`
                            : `Edit note for Hadith #${activeHadith.id}`
                          : isAr
                          ? `إضافة ملاحظة أو وسم لحديث #${activeHadith.id}`
                          : `Add note or tag to Hadith #${activeHadith.id}`
                        : isAr
                        ? `حفظ وإضافة ملاحظة لحديث #${activeHadith.id}`
                        : `Bookmark & note Hadith #${activeHadith.id}`}
                    </Text>
                    {!!activeHadith.chapter && (
                      <Text
                        numberOfLines={1}
                        style={[styles.quickSub, { color: colors.sub }, isAr && styles.rtl]}
                      >
                        {activeHadith.chapter}
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              )}

              {bookmarks.length > 0 && (
                <>
                  <TextInput
                    value={search}
                    onChangeText={setSearch}
                    returnKeyType="search"
                    onSubmitEditing={() => Keyboard.dismiss()}
                    placeholder={
                      inputLang === 'ar'
                        ? 'ابحث في المحفوظات والملاحظات والوسوم أو رقم الحديث...'
                        : 'Search bookmarks, notes, tags, or hadith #...'
                    }
                    placeholderTextColor={colors.sub}
                    textAlign={inputAlign}
                    style={[
                      styles.searchInput,
                      {
                        backgroundColor: colors.inputBg,
                        borderColor: colors.border,
                        color: colors.text,
                        writingDirection: inputDir,
                      },
                    ]}
                  />

                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    style={styles.filterScroll}
                    contentContainerStyle={[styles.filterRow, isAr && styles.rowRtl]}
                  >
                    {filterChips.map((fc) => {
                      const active = filterKey === fc.key;
                      return (
                        <TouchableOpacity
                          key={fc.key}
                          onPress={() => setFilterKey(fc.key)}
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
                            {`${fc.label} (${fc.count})`}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                </>
              )}

              {bookmarks.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={[styles.emptyText, { color: colors.sub }]}>
                    {isAr
                      ? 'لا توجد أحاديث محفوظة بعد.\nاستخدم الزر بالأعلى لإضافة أول ملاحظة، أو اضغط «🔖 حفظ» أثناء القراءة.'
                      : 'No saved hadiths yet.\nTap the card above to write your first note, or tap "🔖 Save" while reading.'}
                  </Text>
                </View>
              ) : filtered.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text style={[styles.emptyText, { color: colors.sub }]}>
                    {isAr
                      ? 'لا توجد نتائج مطابقة للبحث أو الوسم المحدد.'
                      : 'No entries match your search or selected tag.'}
                  </Text>
                </View>
              ) : (
                <ScrollView
                  showsVerticalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  style={{ flexShrink: 1 }}
                >
                  {filtered.map((b) => {
                    const hasNote = Boolean((b.note || '').trim());
                    const dt = formatDateYMD(b.updatedAt || b.savedAt);
                    return (
                      <View
                        key={b.id}
                        style={[
                          styles.entryCard,
                          { backgroundColor: colors.card, borderColor: colors.border },
                        ]}
                      >
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => {
                            Keyboard.dismiss();
                            onJumpToHadith(b.id);
                            onClose();
                          }}
                        >
                          <View style={[styles.metaRow, isAr && styles.rowRtl]}>
                            <Text style={[styles.hidBadge, { color: colors.gold }]}>
                              {isAr ? `حديث رقم ${b.id}` : `Hadith #${b.id}`}
                            </Text>
                            {!!b.chapter && (
                              <Text
                                numberOfLines={1}
                                style={[styles.chapterText, { color: colors.sub }]}
                              >
                                {b.chapter}
                              </Text>
                            )}
                          </View>

                          {!!b.snippet && (
                            <Text
                              numberOfLines={2}
                              style={[
                                styles.snippetText,
                                { color: colors.text },
                                isAr && styles.rtl,
                              ]}
                            >
                              {b.snippet}
                            </Text>
                          )}

                          {hasNote && (
                            <View
                              style={[
                                styles.notePreviewBox,
                                {
                                  backgroundColor: colors.inputBg,
                                  borderRightWidth: isAr ? 3 : 0,
                                  borderLeftWidth: isAr ? 0 : 3,
                                  borderColor: colors.gold,
                                },
                              ]}
                            >
                              <Text
                                numberOfLines={3}
                                style={[
                                  styles.notePreviewText,
                                  { color: colors.text },
                                  isAr && styles.rtl,
                                ]}
                              >
                                {b.note}
                              </Text>
                            </View>
                          )}

                          {b.tags && b.tags.length > 0 && (
                            <View style={[styles.entryTagsRow, isAr && styles.rowRtl]}>
                              {b.tags.map((t) => (
                                <View
                                  key={`${b.id}-${t}`}
                                  style={[styles.miniTag, { backgroundColor: colors.tagBg }]}
                                >
                                  <Text style={[styles.miniTagText, { color: colors.gold }]}>
                                    {`#${tagLabel(t, isAr)}`}
                                  </Text>
                                </View>
                              ))}
                            </View>
                          )}
                        </TouchableOpacity>

                        <View
                          style={[
                            styles.entryActions,
                            isAr && styles.rowRtl,
                            { borderTopColor: colors.border },
                          ]}
                        >
                          <TouchableOpacity
                            onPress={() => openEditor(b)}
                            style={styles.entryActBtn}
                          >
                            <Text style={[styles.entryActText, { color: colors.gold }]}>
                              {hasNote
                                ? isAr
                                  ? '✎ تعديل الملاحظة'
                                  : '✎ Edit Note'
                                : isAr
                                ? '＋ ملاحظة / وسم'
                                : '＋ Note / Tag'}
                            </Text>
                          </TouchableOpacity>

                          <View style={[styles.entryRightBtns, isAr && styles.rowRtl]}>
                            {!!dt && (
                              <Text style={[styles.dateText, { color: colors.sub }]}>
                                {dt}
                              </Text>
                            )}
                            <TouchableOpacity
                              onPress={() => shareSingle(b)}
                              style={styles.iconActBtn}
                            >
                              <Text style={[styles.iconActText, { color: colors.sub }]}>
                                📤
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => confirmDelete(b)}
                              style={styles.iconActBtn}
                            >
                              <Text style={[styles.iconActText, { color: colors.danger }]}>
                                ✕
                              </Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>
              )}
            </>
          )}

          {/* Docked Keyboard Dismiss & Direction Toolbar */}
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
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.62)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    padding: 16,
    maxHeight: '88%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  subtitle: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 1,
  },
  exportBtn: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  exportBtnText: {
    fontSize: 11,
    fontWeight: '800',
  },
  backBtn: {
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  backText: {
    fontSize: 14,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 6,
  },
  closeText: {
    fontSize: 18,
    fontWeight: '700',
  },
  quickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  quickIcon: {
    fontSize: 18,
    fontWeight: '800',
    color: '#D4A359',
  },
  quickTitle: {
    fontSize: 13,
    fontWeight: '800',
  },
  quickSub: {
    fontSize: 11,
    marginTop: 1,
  },
  searchInput: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    marginBottom: 8,
  },
  filterScroll: {
    flexGrow: 0,
    marginBottom: 10,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
  },
  chip: {
    borderWidth: 1,
    borderRadius: 15,
    paddingHorizontal: 11,
    paddingVertical: 5,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyBox: {
    paddingVertical: 34,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    lineHeight: 22,
    textAlign: 'center',
  },
  entryCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  hidBadge: {
    fontSize: 13,
    fontWeight: '800',
  },
  chapterText: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  snippetText: {
    fontSize: 13,
    lineHeight: 20,
    opacity: 0.92,
  },
  notePreviewBox: {
    marginTop: 7,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 7,
  },
  notePreviewText: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  entryTagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    marginTop: 7,
  },
  miniTag: {
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  miniTagText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  entryActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 9,
    paddingTop: 7,
    borderTopWidth: 1,
  },
  entryActBtn: {
    paddingVertical: 2,
    paddingHorizontal: 2,
  },
  entryActText: {
    fontSize: 12,
    fontWeight: '800',
  },
  entryRightBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dateText: {
    fontSize: 10,
    fontWeight: '600',
  },
  iconActBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  iconActText: {
    fontSize: 14,
    fontWeight: '800',
  },
  editorRefCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 6,
    marginTop: 4,
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 10,
  },
  customTagRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
    alignItems: 'center',
  },
  customTagInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 7,
    fontSize: 13,
  },
  addTagBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  addTagText: {
    fontSize: 12,
    fontWeight: '800',
  },
  noteInput: {
    minHeight: 110,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    lineHeight: 22,
    marginBottom: 12,
  },
  primaryBtn: {
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 10,
  },
  primaryBtnText: {
    color: '#121A17',
    fontSize: 14,
    fontWeight: '800',
  },
  deleteLinkBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
    marginBottom: 8,
  },
  deleteLinkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  kbToolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    marginHorizontal: -16,
    marginTop: 8,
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
