import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';

const CATEGORY_BADGES = {
  location: { label: 'Mosque Geofence', bg: 'bg-emerald-900/60', text: 'text-emerald-300' },
  weather: { label: 'Weather Trigger', bg: 'bg-sky-900/60', text: 'text-sky-300' },
  movement: { label: 'Movement / Travel', bg: 'bg-amber-900/60', text: 'text-amber-300' },
  time: { label: 'Sunrise / Sunset', bg: 'bg-purple-900/60', text: 'text-purple-300' },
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
      className={`rounded-2xl p-5 mb-4 border overflow-hidden ${
        highlighted
          ? 'bg-emerald-950/90 border-emerald-500'
          : 'bg-slate-900 border-slate-800'
      }`}
    >
      {/* Top Row: Category Badge (Left) + Favorite Star (Pinned Right) */}
      <View className="flex-row justify-between items-center mb-3">
        <View className={`px-3 py-1 rounded-full ${badge.bg}`}>
          <Text className={`text-xs font-semibold ${badge.text}`}>{badge.label}</Text>
        </View>

        {onToggleFavorite && (
          <TouchableOpacity
            onPress={() => onToggleFavorite(dua.slug)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={{ fontSize: 20, color: isFavorite ? '#fbbf24' : '#64748b' }}>
              {isFavorite ? '★' : '☆'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Title */}
      <Text style={{ color: '#ffffff' }} className="text-lg font-bold text-white mb-1">
        {dua.title}
      </Text>

      {/* Hadith / Quran Reference (wraps cleanly on any screen width) */}
      <Text style={{ color: '#94a3b8' }} className="text-xs text-slate-400 mb-3">
        Source: {dua.reference}
      </Text>

      {/* Arabic Text */}
      <Text
        style={{ color: '#a7f3d0', writingDirection: 'rtl' }}
        className="text-2xl text-emerald-200 text-right leading-10 mb-4 font-semibold"
      >
        {dua.arabic}
      </Text>

      {/* Transliteration */}
      <Text style={{ color: '#cbd5e1' }} className="text-sm italic text-slate-300 mb-2">
        {dua.transliteration}
      </Text>

      {/* Translation */}
      <Text style={{ color: '#94a3b8' }} className="text-sm text-slate-400 leading-5">
        {dua.translation}
      </Text>
    </View>
  );
}