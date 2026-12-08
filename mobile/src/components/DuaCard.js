import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { CATEGORY_LABELS, DUA_AR_META } from '../i18n/translations';

const CATEGORY_COLORS = {
  location: { bg: 'bg-emerald-900/60', text: 'text-emerald-300' },
  weather: { bg: 'bg-sky-900/60', text: 'text-sky-300' },
  movement: { bg: 'bg-amber-900/60', text: 'text-amber-300' },
  time: { bg: 'bg-purple-900/60', text: 'text-purple-300' },
};

export default function DuaCard({
  dua,
  highlighted = false,
  isFavorite = false,
  onToggleFavorite,
  lang = 'en',
}) {
  const isAr = lang === 'ar';
  const colors = CATEGORY_COLORS[dua.category] || CATEGORY_COLORS.time;
  const badgeLabel = (CATEGORY_LABELS[lang] || CATEGORY_LABELS.en)[dua.category] || '';
  const arMeta = DUA_AR_META[dua.slug];

  const title = isAr ? arMeta?.title || dua.title : dua.title;
  const reference = isAr ? arMeta?.reference || dua.reference : dua.reference;

  return (
    <View
      style={{
        backgroundColor: highlighted ? '#06261d' : '#0b1512',
        borderColor: highlighted ? '#10b981' : '#162923',
      }}
      className="rounded-3xl p-5 mb-4 border overflow-hidden"
    >
      {/* Top Row: Category Badge + Bookmark */}
      <View className="flex-row justify-between items-center mb-3">
        <View className={`px-3 py-1 rounded-full ${colors.bg}`}>
          <Text className={`text-[11px] font-semibold tracking-wide ${colors.text}`}>
            {badgeLabel}
          </Text>
        </View>

        {onToggleFavorite && (
          <TouchableOpacity
            onPress={() => onToggleFavorite(dua.slug)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Text style={{ fontSize: 20, color: isFavorite ? '#eab308' : '#475569' }}>
              {isFavorite ? '★' : '☆'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Title & Authentic Source */}
      <Text
        style={{
          color: '#f8fafc',
          textAlign: isAr ? 'right' : 'left',
          writingDirection: isAr ? 'rtl' : 'ltr',
        }}
        className="text-lg font-bold mb-0.5"
      >
        {title}
      </Text>
      <Text
        style={{
          color: '#64748b',
          textAlign: isAr ? 'right' : 'left',
          writingDirection: isAr ? 'rtl' : 'ltr',
        }}
        className="text-xs mb-4"
      >
        {reference}
      </Text>

      {/* Arabic Box */}
      <View
        style={{ backgroundColor: 'rgba(255,255,255,0.03)', borderColor: 'rgba(16,185,129,0.15)' }}
        className="rounded-2xl p-4 border"
      >
        <Text
          style={{ color: '#d1fae5', writingDirection: 'rtl', lineHeight: 40 }}
          className="text-2xl text-right font-semibold"
        >
          {dua.arabic}
        </Text>
      </View>

      {/* English Transliteration & Translation (shown in English mode) */}
      {!isAr && (
        <View className="mt-4">
          <Text style={{ color: '#cbd5e1' }} className="text-sm italic mb-2 leading-5">
            {dua.transliteration}
          </Text>
          <Text style={{ color: '#94a3b8' }} className="text-sm leading-5">
            {dua.translation}
          </Text>
        </View>
      )}
    </View>
  );
}