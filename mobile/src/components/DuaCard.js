import React from 'react';
import { View, Text } from 'react-native';

const CATEGORY_BADGES = {
  location: { label: 'Mosque Geofence', bg: 'bg-emerald-900/60', text: 'text-emerald-300' },
  weather: { label: 'Weather Trigger', bg: 'bg-sky-900/60', text: 'text-sky-300' },
  movement: { label: 'Travel (>15 mph)', bg: 'bg-amber-900/60', text: 'text-amber-300' },
  time: { label: 'Sunrise / Sunset', bg: 'bg-purple-900/60', text: 'text-purple-300' },
};

export default function DuaCard({ dua, highlighted = false }) {
  const badge = CATEGORY_BADGES[dua.category] || CATEGORY_BADGES.time;

  return (
    <View
      className={`rounded-2xl p-5 mb-4 border ${
        highlighted
          ? 'bg-emerald-950/90 border-emerald-500'
          : 'bg-slate-900 border-slate-800'
      }`}
    >
      {/* Top Row: Category Badge + Reference */}
      <View className="flex-row justify-between items-center mb-3">
        <View className={`px-3 py-1 rounded-full ${badge.bg}`}>
          <Text className={`text-xs font-semibold ${badge.text}`}>{badge.label}</Text>
        </View>
        <Text className="text-xs text-slate-400">{dua.reference}</Text>
      </View>

      {/* Title */}
      <Text className="text-lg font-bold text-white mb-3">{dua.title}</Text>

      {/* Arabic Text */}
      <Text
        className="text-2xl text-emerald-200 text-right leading-10 mb-4 font-semibold"
        style={{ writingDirection: 'rtl' }}
      >
        {dua.arabic}
      </Text>

      {/* Transliteration */}
      <Text className="text-sm italic text-slate-300 mb-2">{dua.transliteration}</Text>

      {/* Translation */}
      <Text className="text-sm text-slate-400 leading-5">{dua.translation}</Text>
    </View>
  );
}