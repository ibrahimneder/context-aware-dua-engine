import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';

const CATEGORY_BADGES = {
  location: { label: 'Masjid', bg: 'bg-emerald-900/60', text: 'text-emerald-300' },
  weather: { label: 'Weather', bg: 'bg-sky-900/60', text: 'text-sky-300' },
  movement: { label: 'Travel', bg: 'bg-amber-900/60', text: 'text-amber-300' },
  time: { label: 'Adhkar', bg: 'bg-purple-900/60', text: 'text-purple-300' },
};

export default function DuaCard({
  dua,
  highlighted = false,
  isFavorite = false,
  onToggleFavorite,
}) {
  const badge = CATEGORY_BADGES[dua.category] || CATEGORY_BADGES.time;

  return (
    <View
      style={{
        backgroundColor: highlighted ? '#06261d' : '#0b1512',
        borderColor: highlighted ? '#10b981' : '#162923',
      }}
      className="rounded-3xl p-5 mb-4 border overflow-hidden"
    >
      {/* Top Row: Subtle Pill + Bookmark */}
      <View className="flex-row justify-between items-center mb-3">
        <View className={`px-3 py-1 rounded-full ${badge.bg}`}>
          <Text className={`text-[11px] font-semibold tracking-wide ${badge.text}`}>
            {badge.label}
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
      <Text style={{ color: '#f8fafc' }} className="text-lg font-bold mb-0.5">
        {dua.title}
      </Text>
      <Text style={{ color: '#64748b' }} className="text-xs mb-4">
        {dua.reference}
      </Text>

      {/* Arabic Box */}
      <View
        style={{ backgroundColor: 'rgba(255,255,255,0.03)', borderColor: 'rgba(16,185,129,0.15)' }}
        className="rounded-2xl p-4 mb-4 border"
      >
        <Text
          style={{ color: '#d1fae5', writingDirection: 'rtl', lineHeight: 40 }}
          className="text-2xl text-right font-semibold"
        >
          {dua.arabic}
        </Text>
      </View>

      {/* Transliteration */}
      <Text style={{ color: '#cbd5e1' }} className="text-sm italic mb-2 leading-5">
        {dua.transliteration}
      </Text>

      {/* Translation */}
      <Text style={{ color: '#94a3b8' }} className="text-sm leading-5">
        {dua.translation}
      </Text>
    </View>
  );
}