import './global.css';
import React, { useEffect, useState, useCallback } from 'react';
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import DuaCard from './src/components/DuaCard';
import {
  startContextEngine,
  stopContextEngine,
  evaluateContext,
} from './src/tasks/contextTracker';

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const CACHE_DUAS_KEY = '@dua_engine_cached_duas';
const CACHE_PRAYERS_KEY = '@dua_engine_cached_prayers';
const FAVORITES_KEY = '@dua_engine_favorites';

const PRAYER_ORDER = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

function formatTo12Hour(timeStr) {
  if (!timeStr) return '--:--';
  const clean = timeStr.split(' ')[0];
  const [hourStr, minStr] = clean.split(':');
  let hour = parseInt(hourStr, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12 || 12;
  return `${hour}:${minStr} ${ampm}`;
}

function getNextPrayerInfo(timings) {
  if (!timings) return null;
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();

  for (const name of PRAYER_ORDER) {
    const clean = (timings[name] || '').split(' ')[0];
    const [h, m] = clean.split(':').map(Number);
    if (isNaN(h) || isNaN(m)) continue;
    const prayerMins = h * 60 + m;
    if (prayerMins > nowMins) {
      const diff = prayerMins - nowMins;
      const hrs = Math.floor(diff / 60);
      const mins = diff % 60;
      const countdown = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
      return { name, countdown };
    }
  }
  return { name: 'Fajr', countdown: 'Tomorrow' };
}

function MainScreen() {
  const [engineActive, setEngineActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [isOfflineCache, setIsOfflineCache] = useState(false);

  const [context, setContext] = useState(null);
  const [triggeredDuas, setTriggeredDuas] = useState([]);
  const [allDuas, setAllDuas] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [prayerData, setPrayerData] = useState(null);
  const [prayerError, setPrayerError] = useState(null);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'prayers' | 'favorites'

  const loadLocalStorage = useCallback(async () => {
    try {
      const [cachedJson, favJson, prayersJson] = await Promise.all([
        AsyncStorage.getItem(CACHE_DUAS_KEY),
        AsyncStorage.getItem(FAVORITES_KEY),
        AsyncStorage.getItem(CACHE_PRAYERS_KEY),
      ]);
      if (cachedJson) {
        const parsed = JSON.parse(cachedJson);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAllDuas(parsed);
          setIsOfflineCache(true);
        }
      }
      if (favJson) {
        const parsedFavs = JSON.parse(favJson);
        if (Array.isArray(parsedFavs)) setFavorites(parsedFavs);
      }
      if (prayersJson) {
        setPrayerData(JSON.parse(prayersJson));
      }
    } catch (err) {
      console.warn('Could not read local cache:', err.message);
    }
  }, []);

  const toggleFavorite = async (slug) => {
    const updated = favorites.includes(slug)
      ? favorites.filter((s) => s !== slug)
      : [...favorites, slug];
    setFavorites(updated);
    try {
      await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(updated));
    } catch (err) {
      console.warn('Could not save favorite:', err.message);
    }
  };

  const fetchAllDuas = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/duas`);
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        setAllDuas(data);
        setIsOfflineCache(false);
        await AsyncStorage.setItem(CACHE_DUAS_KEY, JSON.stringify(data));
      }
    } catch (err) {
      console.warn('Using cached Duas:', err.message);
    }
  }, []);

  const fetchPrayerTimes = useCallback(async (lat, lon) => {
  setPrayerError(null);
  try {
    const res = await fetch(`${API_URL}/api/prayer-times?lat=${lat}&lon=${lon}&method=2`);
    if (res.ok) {
      const data = await res.json();
      if (data?.timings) {
        setPrayerData(data);
        await AsyncStorage.setItem(CACHE_PRAYERS_KEY, JSON.stringify(data));
        return;
      }
    }
    throw new Error('Backend prayer route unavailable');
  } catch {
    try {
      const ts = Math.floor(Date.now() / 1000);
      const directRes = await fetch(
        `https://api.aladhan.com/v1/timings/${ts}?latitude=${lat}&longitude=${lon}&method=2`
      );
      const json = await directRes.json();
      const d = json?.data;
      if (d?.timings) {
        const formatted = {
          timings: {
            Fajr: d.timings.Fajr,
            Sunrise: d.timings.Sunrise,
            Dhuhr: d.timings.Dhuhr,
            Asr: d.timings.Asr,
            Maghrib: d.timings.Maghrib,
            Isha: d.timings.Isha,
          },
          hijriDate: `${d.date.hijri.day} ${d.date.hijri.month.en} ${d.date.hijri.year} AH`,
          gregorianDate: d.date.readable,
          methodName: d.meta?.method?.name || 'ISNA',
        };
        setPrayerData(formatted);
        await AsyncStorage.setItem(CACHE_PRAYERS_KEY, JSON.stringify(formatted));
        return;
      }
      setPrayerError('Could not load prayer times.');
    } catch (fallbackErr) {
      setPrayerError(fallbackErr.message);
    }
  }
}, []);

  const refreshLiveContext = useCallback(
    async (overrides = {}) => {
      setError(null);
      try {
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

        const speedMph =
          overrides.speedMph !== undefined
            ? overrides.speedMph
            : pos.coords.speed && pos.coords.speed > 0
            ? pos.coords.speed * 2.23694
            : 0;

        const [contextRes] = await Promise.all([
          evaluateContext({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            speedMph,
            enteredMosque: overrides.enteredMosque || false,
            simulateWeather: overrides.simulateWeather || null,
          }),
          fetchPrayerTimes(pos.coords.latitude, pos.coords.longitude),
        ]);

        setContext(contextRes.context);
        setTriggeredDuas(contextRes.triggeredDuas || []);
        setIsOfflineCache(false);
      } catch (err) {
        setError(err.message);
      }
    },
    [fetchPrayerTimes]
  );

  useEffect(() => {
    async function init() {
      setLoading(true);
      await loadLocalStorage();
      await fetchAllDuas();
      try {
        await startContextEngine();
        setEngineActive(true);
        await refreshLiveContext();
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [loadLocalStorage, fetchAllDuas, refreshLiveContext]);

  const toggleEngine = async () => {
    if (engineActive) {
      await stopContextEngine();
      setEngineActive(false);
    } else {
      try {
        await startContextEngine();
        setEngineActive(true);
        await refreshLiveContext();
      } catch (err) {
        setError(err.message);
      }
    }
  };

  const onPullRefresh = async () => {
    setRefreshing(true);
    await refreshLiveContext();
    await fetchAllDuas();
    setRefreshing(false);
  };

  const nextPrayer = getNextPrayerInfo(prayerData?.timings);
  const favoriteDuas = allDuas.filter((d) => favorites.includes(d.slug));

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#020617' }}
      className="flex-1 bg-slate-950"
    >
      <StatusBar barStyle="light-content" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 48 }}
        className="flex-1 px-4 pt-4"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onPullRefresh} tintColor="#34d399" />
        }
      >
        {/* Header */}
        <View className="flex-row justify-between items-center mb-5 mt-2">
          <View>
            <Text style={{ color: '#34d399' }} className="text-xs uppercase tracking-widest text-emerald-400 font-semibold">
              Sunni Adhkar & Duas
            </Text>
            <Text style={{ color: '#ffffff' }} className="text-2xl font-bold text-white">
              Dua Engine
            </Text>
          </View>

          <TouchableOpacity
            onPress={toggleEngine}
            className={`px-4 py-2 rounded-full border ${
              engineActive
                ? 'bg-emerald-900/50 border-emerald-500'
                : 'bg-slate-800 border-slate-700'
            }`}
          >
            <Text
              style={{ color: engineActive ? '#6ee7b7' : '#94a3b8' }}
              className={`text-xs font-bold ${
                engineActive ? 'text-emerald-300' : 'text-slate-400'
              }`}
            >
              {engineActive ? '● Engine Active' : '○ Engine Paused'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Offline / Cold-Start Notice */}
        {isOfflineCache && (
          <View className="bg-amber-950/60 border border-amber-700 rounded-xl p-3 mb-4">
            <Text style={{ color: '#fcd34d' }} className="text-amber-300 text-xs">
              Showing offline cached data while connecting to cloud server...
            </Text>
          </View>
        )}

        {/* Error Banner (dev only or real permission issue) */}
        {error && (
          <View className="bg-red-950/70 border border-red-700 rounded-xl p-3 mb-4">
            <Text style={{ color: '#fca5a5' }} className="text-red-300 text-xs">{error}</Text>
          </View>
        )}

        {/* Live Context Telemetry */}
        <View className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-5">
          <View className="flex-row justify-between items-center mb-3">
            <Text style={{ color: '#e2e8f0' }} className="text-sm font-bold text-slate-200">
              Live Context Sensors
            </Text>
            <TouchableOpacity onPress={() => refreshLiveContext()}>
              <Text style={{ color: '#34d399' }} className="text-xs text-emerald-400 font-semibold">
                Refresh
              </Text>
            </TouchableOpacity>
          </View>

          {loading && !context ? (
            <ActivityIndicator color="#34d399" className="py-4" />
          ) : context ? (
            <View className="flex-row flex-wrap justify-between">
              <View className="w-[48%] bg-slate-950 rounded-xl p-3 mb-2">
                <Text className="text-xs text-slate-400">Weather</Text>
                <Text style={{ color: '#ffffff' }} className="text-sm font-semibold text-white mt-1">
                  {context.weatherMain} · {context.tempF}°F
                </Text>
              </View>

              <View className="w-[48%] bg-slate-950 rounded-xl p-3 mb-2">
                <Text className="text-xs text-slate-400">GPS Speed</Text>
                <Text style={{ color: '#ffffff' }} className="text-sm font-semibold text-white mt-1">
                  {context.speedMph} mph
                </Text>
              </View>

              <View className="w-[48%] bg-slate-950 rounded-xl p-3">
                <Text className="text-xs text-slate-400">Adhkar Window</Text>
                <Text style={{ color: '#ffffff' }} className="text-sm font-semibold text-white mt-1 capitalize">
                  {context.activeTimeWindow || 'Day / Night'}
                </Text>
              </View>

              <View className="w-[48%] bg-slate-950 rounded-xl p-3">
                <Text className="text-xs text-slate-400">Mosque Geofence</Text>
                <Text style={{ color: '#ffffff' }} className="text-sm font-semibold text-white mt-1">
                  {context.enteredMosque ? 'Inside Mosque' : 'Monitoring'}
                </Text>
              </View>
            </View>
          ) : (
            <Text style={{ color: '#94a3b8' }} className="text-xs text-slate-400">
              Waiting for GPS & weather data...
            </Text>
          )}
        </View>

        {/* Developer-Only Trigger Simulator (automatically hidden in standalone production builds) */}
        {__DEV__ && (
          <View className="mb-6">
            <Text className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-2">
              Dev Simulator (Hidden from End Users)
            </Text>
            <View className="flex-row gap-2">
              <TouchableOpacity
                onPress={() => refreshLiveContext({ simulateWeather: 'Rain' })}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl py-2.5 items-center"
              >
                <Text style={{ color: '#7dd3fc' }} className="text-xs font-semibold text-sky-300">
                  Rain
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => refreshLiveContext({ speedMph: 35 })}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl py-2.5 items-center"
              >
                <Text style={{ color: '#fcd34d' }} className="text-xs font-semibold text-amber-300">
                  &gt;15 mph
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => refreshLiveContext({ enteredMosque: true })}
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl py-2.5 items-center"
              >
                <Text style={{ color: '#6ee7b7' }} className="text-xs font-semibold text-emerald-300">
                  Mosque
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() =>
                  refreshLiveContext({ speedMph: 0, enteredMosque: false, simulateWeather: null })
                }
                className="flex-1 bg-slate-800 border border-slate-700 rounded-xl py-2.5 items-center"
              >
                <Text style={{ color: '#cbd5e1' }} className="text-xs font-semibold text-slate-300">
                  Reset
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Active Context-Triggered Duas */}
        <Text style={{ color: '#ffffff' }} className="text-lg font-bold text-white mb-3">
          Active Context Duas
        </Text>
        {triggeredDuas.length > 0 ? (
          triggeredDuas.map((dua) => (
            <DuaCard
              key={dua._id || dua.slug}
              dua={dua}
              highlighted
              isFavorite={favorites.includes(dua.slug)}
              onToggleFavorite={toggleFavorite}
            />
          ))
        ) : (
          <View className="bg-slate-900 border border-slate-800 rounded-2xl p-5 mb-6">
            <Text style={{ color: '#cbd5e1' }} className="text-slate-300 text-sm font-medium">
              No context trigger active right now.
            </Text>
            <Text style={{ color: '#64748b' }} className="text-slate-500 text-xs mt-1">
              Duas appear here automatically when it rains, you travel above 15 mph, enter a
              mosque, or reach sunrise/sunset.
            </Text>
          </View>
        )}

        {/* 3-Tab Switcher: All Duas | Prayer Times | Favorites */}
        <View className="flex-row gap-2 mb-4 mt-2">
          <TouchableOpacity
            onPress={() => setActiveTab('all')}
            className={`flex-1 py-2.5 rounded-xl items-center border ${
              activeTab === 'all'
                ? 'bg-emerald-900/50 border-emerald-500'
                : 'bg-slate-900 border-slate-800'
            }`}
          >
            <Text
              style={{ color: activeTab === 'all' ? '#6ee7b7' : '#94a3b8' }}
              className="text-xs font-bold"
            >
              All Duas ({allDuas.length})
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('prayers')}
            className={`flex-1 py-2.5 rounded-xl items-center border ${
              activeTab === 'prayers'
                ? 'bg-sky-900/50 border-sky-500'
                : 'bg-slate-900 border-slate-800'
            }`}
          >
            <Text
              style={{ color: activeTab === 'prayers' ? '#7dd3fc' : '#94a3b8' }}
              className="text-xs font-bold"
            >
              Prayer Times
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setActiveTab('favorites')}
            className={`flex-1 py-2.5 rounded-xl items-center border ${
              activeTab === 'favorites'
                ? 'bg-amber-900/40 border-amber-500'
                : 'bg-slate-900 border-slate-800'
            }`}
          >
            <Text
              style={{ color: activeTab === 'favorites' ? '#fcd34d' : '#94a3b8' }}
              className="text-xs font-bold"
            >
              ★ Favorites ({favorites.length})
            </Text>
          </TouchableOpacity>
        </View>

        {/* Tab Content */}
        <View className="pb-10">
          {activeTab === 'all' &&
            allDuas.map((dua) => (
              <DuaCard
                key={dua._id || dua.slug}
                dua={dua}
                isFavorite={favorites.includes(dua.slug)}
                onToggleFavorite={toggleFavorite}
              />
            ))}

          {activeTab === 'prayers' && (
            <View className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
              {prayerData?.timings ? (
                <>
                  <View className="flex-row justify-between items-center mb-4">
                    <View>
                      <Text style={{ color: '#7dd3fc' }} className="text-xs font-semibold">
                        {prayerData.hijriDate}
                      </Text>
                      <Text style={{ color: '#94a3b8' }} className="text-xs mt-0.5">
                        {prayerData.gregorianDate} · {prayerData.methodName}
                      </Text>
                    </View>
                  </View>

                  {nextPrayer && (
                    <View className="bg-emerald-950/80 border border-emerald-500 rounded-xl p-3 mb-4 flex-row justify-between items-center">
                      <Text style={{ color: '#6ee7b7' }} className="text-sm font-bold">
                        Next: {nextPrayer.name}
                      </Text>
                      <Text style={{ color: '#a7f3d0' }} className="text-xs font-semibold">
                        in {nextPrayer.countdown}
                      </Text>
                    </View>
                  )}

                  {PRAYER_ORDER.map((name) => {
                    const isNext = nextPrayer?.name === name;
                    return (
                      <View
                        key={name}
                        className={`flex-row justify-between items-center py-3 px-3 rounded-xl mb-1.5 ${
                          isNext ? 'bg-slate-800' : 'bg-slate-950/60'
                        }`}
                      >
                        <Text
                          style={{ color: isNext ? '#6ee7b7' : '#e2e8f0' }}
                          className="text-sm font-semibold"
                        >
                          {name}
                        </Text>
                        <Text
                          style={{ color: isNext ? '#6ee7b7' : '#ffffff' }}
                          className="text-sm font-bold"
                        >
                          {formatTo12Hour(prayerData.timings[name])}
                        </Text>
                      </View>
                    );
                  })}
                </>
              ) : (
                <View>
                      <Text style={{ color: '#94a3b8' }} className="text-sm mb-3">
                          {prayerError || 'Loading live Sunni prayer times for your location...'}
                      </Text>
                      <TouchableOpacity
                    onPress={() => refreshLiveContext()}
                    className="bg-sky-900/50 border border-sky-500 rounded-xl py-2.5 items-center"
  >
                    <Text style={{ color: '#7dd3fc' }} className="text-xs font-bold">
                     Retry Prayer Times
                      </Text>
                </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {activeTab === 'favorites' &&
            (favoriteDuas.length > 0 ? (
              favoriteDuas.map((dua) => (
                <DuaCard
                  key={dua._id || dua.slug}
                  dua={dua}
                  isFavorite={true}
                  onToggleFavorite={toggleFavorite}
                />
              ))
            ) : (
              <View className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
                <Text style={{ color: '#94a3b8' }} className="text-sm">
                  Tap the ☆ icon on any Dua card to save it to your Favorites.
                </Text>
              </View>
            ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <MainScreen />
    </SafeAreaProvider>
  );
}