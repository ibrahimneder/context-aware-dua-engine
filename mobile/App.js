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
  Animated,
  Image,
  Switch,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import DuaCard from './src/components/DuaCard';
import HelpModal from './src/components/HelpModal';
import {
  LANG_KEY,
  UI_TEXT,
  PRAYER_LABELS,
  WEATHER_AR,
  HIJRI_MONTHS_AR,
} from './src/i18n/translations';
import {
  startContextEngine,
  stopContextEngine,
  evaluateContext,
  scheduleDailyPrayerNotifications,
  cancelDailyPrayerNotifications,
} from './src/tasks/contextTracker';

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const CACHE_DUAS_KEY = '@dua_engine_cached_duas';
const CACHE_PRAYERS_KEY = '@dua_engine_cached_prayers';
const FAVORITES_KEY = '@dua_engine_favorites';
const PRAYER_ALERTS_KEY = '@dua_engine_prayer_alerts';
const UNIT_PREF_KEY = '@dua_engine_unit_pref';

const PRAYER_ORDER = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

function formatTo12Hour(timeStr, lang = 'en') {
  if (!timeStr) return '--:--';
  const clean = timeStr.split(' ')[0];
  const [hourStr, minStr] = clean.split(':');
  let hour = parseInt(hourStr, 10);
  const ampm =
    lang === 'ar' ? (hour >= 12 ? 'م' : 'ص') : hour >= 12 ? 'PM' : 'AM';
  hour = hour % 12 || 12;
  return `${hour}:${minStr} ${ampm}`;
}

function getNextPrayerInfo(timings, lang = 'en') {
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
      const countdown =
        lang === 'ar'
          ? hrs > 0
            ? `${hrs} س ${mins} د`
            : `${mins} د`
          : hrs > 0
          ? `${hrs}h ${mins}m`
          : `${mins}m`;
      return { name, countdown, time: formatTo12Hour(timings[name], lang) };
    }
  }
  return {
    name: 'Fajr',
    countdown: UI_TEXT[lang].tomorrow,
    time: formatTo12Hour(timings.Fajr, lang),
  };
}

function getSpecialIslamicDay(hijri, lang = 'en') {
  const isFriday = new Date().getDay() === 5;
  const m = hijri?.monthNumber;
  const d = hijri?.day;
  const isAr = lang === 'ar';

  if (m === 10 && d === 1) {
    return {
      title: isAr ? 'عيد مبارك!' : 'Eid Mubarak!',
      subtitle: isAr
        ? 'تقبل الله منا ومنكم · عيد الفطر'
        : 'TaqabbalAllahu minna wa minkum · Eid al-Fitr',
    };
  }
  if (m === 12 && d === 10) {
    return {
      title: isAr ? 'عيد مبارك!' : 'Eid Mubarak!',
      subtitle: isAr
        ? 'تقبل الله منا ومنكم · عيد الأضحى'
        : 'TaqabbalAllahu minna wa minkum · Eid al-Adha',
    };
  }
  if (m === 12 && d === 9) {
    return {
      title: isAr ? 'يوم عرفة' : 'Day of Arafah',
      subtitle: isAr ? 'أكثروا من الدعاء والتكبير اليوم' : 'Make abundant Dua & Takbir today',
    };
  }
  if (m === 12 && d >= 1 && d <= 9) {
    return {
      title: isAr ? 'عشر ذي الحجة المباركة' : 'Blessed 10 Days of Dhul Hijjah',
      subtitle: isAr
        ? 'أكثروا من الذكر والتكبير والعمل الصالح'
        : 'Increase in Dhikr, Takbir, and good deeds',
    };
  }
  if (m === 9) {
    return {
      title:
        d >= 21
          ? isAr
            ? 'العشر الأواخر من رمضان'
            : 'Last 10 Nights of Ramadan'
          : isAr
          ? 'رمضان مبارك'
          : 'Ramadan Mubarak',
      subtitle:
        d >= 21
          ? isAr
            ? 'تحروا ليلة القدر · اللهم إنك عفو تحب العفو فاعف عنا'
            : 'Seek Laylatul Qadr · "Allahumma innaka Afuwwun..."'
          : isAr
          ? 'تقبل الله صيامكم وقيامكم'
          : 'May Allah accept your fasting and prayers',
    };
  }
  if (m === 1 && d === 10) {
    return {
      title: isAr ? 'يوم عاشوراء' : 'Day of Ashura',
      subtitle: isAr ? 'يوم مبارك للصيام والشكر' : 'A blessed day of fasting and gratitude',
    };
  }
  if (isFriday) {
    return {
      title: isAr ? 'جمعة مباركة' : "Jumu'ah Mubarak",
      subtitle: isAr
        ? 'لا تنسوا سورة الكهف والصلاة على النبي ﷺ'
        : 'Remember Surah Al-Kahf & Salawat upon the Prophet ﷺ',
    };
  }
  return null;
}

function SalamGreeting() {
  const [visible, setVisible] = useState(true);
  const opacity = React.useRef(new Animated.Value(0)).current;
  const translateY = React.useRef(new Animated.Value(-16)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 450,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: 450,
          useNativeDriver: true,
        }),
      ]),
      Animated.delay(2600),
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: -16,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => setVisible(false));
  }, [opacity, translateY]);

  if (!visible) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 56,
        left: 18,
        right: 18,
        opacity,
        transform: [{ translateY }],
        backgroundColor: '#07241c',
        borderColor: 'rgba(234,179,8,0.5)',
        borderWidth: 1,
        borderRadius: 24,
        paddingVertical: 14,
        paddingHorizontal: 18,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.45,
        shadowRadius: 16,
        elevation: 10,
        zIndex: 50,
      }}
    >
      <Text
        style={{
          color: '#d1fae5',
          writingDirection: 'rtl',
          textAlign: 'center',
          fontSize: 18,
          fontWeight: '700',
        }}
      >
        السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
      </Text>
      <Text
        style={{
          color: '#fde047',
          textAlign: 'center',
          fontSize: 12,
          fontWeight: '600',
          marginTop: 4,
        }}
      >
        As-salamu alaykum wa rahmatullahi wa barakatuh
      </Text>
      <Text
        style={{
          color: '#94a3b8',
          textAlign: 'center',
          fontSize: 11,
          marginTop: 2,
        }}
      >
        Peace, mercy, and blessings of Allah be upon you
      </Text>
    </Animated.View>
  );
}

function MainScreen() {
  const [lang, setLang] = useState('en');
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
  const [prayerAlertsEnabled, setPrayerAlertsEnabled] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [unitPref, setUnitPref] = useState('auto'); // 'auto' | 'metric' | 'imperial'

  const t = UI_TEXT[lang];
  const isAr = lang === 'ar';

  const loadLocalStorage = useCallback(async () => {
    try {
      const [cachedJson, favJson, prayersJson, alertsVal, savedLang, savedUnit] = await Promise.all([
        AsyncStorage.getItem(CACHE_DUAS_KEY),
        AsyncStorage.getItem(FAVORITES_KEY),
        AsyncStorage.getItem(CACHE_PRAYERS_KEY),
        AsyncStorage.getItem(PRAYER_ALERTS_KEY),
        AsyncStorage.getItem(LANG_KEY),
        AsyncStorage.getItem(UNIT_PREF_KEY),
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
      if (alertsVal !== null) {
        setPrayerAlertsEnabled(alertsVal === 'true');
      }
      if (savedLang === 'ar' || savedLang === 'en') {
        setLang(savedLang);
      }
      if (savedUnit === 'auto' || savedUnit === 'metric' || savedUnit === 'imperial') {
        setUnitPref(savedUnit);
      }
    } catch (err) {
      console.warn('Could not read local cache:', err.message);
    }
  }, []);

  const toggleUnitPref = async () => {
    const next =
      unitPref === 'auto'
        ? context?.recommendedUnit === 'metric'
          ? 'imperial'
          : 'metric'
        : unitPref === 'metric'
        ? 'imperial'
        : 'auto';
    setUnitPref(next);
    await AsyncStorage.setItem(UNIT_PREF_KEY, next);
  };

  const toggleLanguage = async () => {
    const nextLang = lang === 'en' ? 'ar' : 'en';
    setLang(nextLang);
    await AsyncStorage.setItem(LANG_KEY, nextLang);
    if (prayerAlertsEnabled && prayerData?.timings) {
      scheduleDailyPrayerNotifications(prayerData.timings, nextLang).catch(() => {});
    }
  };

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

  const fetchPrayerTimes = useCallback(async (lat, lon, method = 3, country = '') => {
    setPrayerError(null);
    try {
      const res = await fetch(
        `${API_URL}/api/prayer-times?lat=${lat}&lon=${lon}&method=${method}&country=${country}`
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.timings && data?.hijri) {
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
          `https://api.aladhan.com/v1/timings/${ts}?latitude=${lat}&longitude=${lon}&method=${method}`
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
            hijri: {
              day: Number(d.date.hijri.day),
              monthNumber: Number(d.date.hijri.month.number),
              monthEn: d.date.hijri.month.en,
              year: d.date.hijri.year,
            },
            hijriDate: `${d.date.hijri.day} ${d.date.hijri.month.en} ${d.date.hijri.year} AH`,
            gregorianDate: d.date.readable,
            methodName: d.meta?.method?.name || 'Muslim World League',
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

        const contextRes = await evaluateContext({
          lat: pos.coords.latitude,
          lon: pos.coords.longitude,
          speedMph,
          enteredMosque: overrides.enteredMosque || false,
          simulateWeather: overrides.simulateWeather || null,
        });

        setContext(contextRes.context);
        setTriggeredDuas(contextRes.triggeredDuas || []);
        setIsOfflineCache(false);

        await fetchPrayerTimes(
          pos.coords.latitude,
          pos.coords.longitude,
          contextRes.context?.recommendedPrayerMethod || 3,
          contextRes.context?.country || ''
        );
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

  useEffect(() => {
    if (prayerData?.timings && prayerAlertsEnabled) {
      scheduleDailyPrayerNotifications(prayerData.timings, lang).catch((err) =>
        console.warn('Prayer alert sync skipped:', err.message)
      );
    }
  }, [prayerData, prayerAlertsEnabled, lang]);

  const togglePrayerAlerts = async (value) => {
    setPrayerAlertsEnabled(value);
    await AsyncStorage.setItem(PRAYER_ALERTS_KEY, String(value));
    if (value && prayerData?.timings) {
      try {
        await scheduleDailyPrayerNotifications(prayerData.timings, lang);
      } catch (err) {
        setError(err.message);
      }
    } else {
      await cancelDailyPrayerNotifications();
    }
  };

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

  const nextPrayer = getNextPrayerInfo(prayerData?.timings, lang);
  const specialDay = getSpecialIslamicDay(prayerData?.hijri, lang);
  const favoriteDuas = allDuas.filter((d) => favorites.includes(d.slug));

  const displayWeather =
    context && (isAr ? WEATHER_AR[context.weatherMain] || context.weatherMain : context.weatherMain);

  const useMetric =
    unitPref === 'metric' || (unitPref === 'auto' && context?.recommendedUnit === 'metric');

  const displayTemp = context
    ? useMetric
      ? `${context.tempC ?? Math.round(((context.tempF - 32) * 5) / 9)}°C`
      : `${context.tempF}°F`
    : '';

  const displaySpeed = context
    ? useMetric
      ? `${context.speedKmh ?? Number((context.speedMph * 1.60934).toFixed(1))} ${t.kmhUnit}`
      : `${context.speedMph} ${t.mphUnit}`
    : '';

  const displayHijriDate = prayerData?.hijri
    ? isAr
      ? `${prayerData.hijri.day} ${HIJRI_MONTHS_AR[prayerData.hijri.monthNumber] || prayerData.hijri.monthEn} ${prayerData.hijri.year} هـ`
      : prayerData.hijriDate
    : prayerData?.hijriDate;

  const nextCountdownLabel = nextPrayer
    ? nextPrayer.countdown === t.tomorrow
      ? t.tomorrow
      : `${t.inPrefix} ${nextPrayer.countdown}`
    : '';

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#050c0a' }}
      className="flex-1"
    >
      <StatusBar barStyle="light-content" />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 18, paddingTop: 14, paddingBottom: 48 }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onPullRefresh} tintColor="#34d399" />
        }
      >
        {/* Header: Logo + Bilingual Title + Help, Language & Live Controls */}
        <View className="flex-row justify-between items-center mb-5 mt-1 gap-2">
          <View className="flex-row items-center gap-3 flex-1">
            <Image
              source={require('./assets/cresent.png')}
              style={{ width: 42, height: 42, borderRadius: 12 }}
            />
            <View style={{ flex: 1 }}>
              <View className="flex-row items-center flex-wrap gap-1.5">
                <Text style={{ color: '#f8fafc', fontSize: 19, fontWeight: '700' }}>
                  DhikrWay
                </Text>
                <Text style={{ color: '#34d399', fontSize: 15, fontWeight: '300' }}>
                  |
                </Text>
                <Text
                  style={{
                    color: '#a7f3d0',
                    fontSize: 17,
                    fontWeight: '700',
                    writingDirection: 'rtl',
                  }}
                >
                  طريق الذكر
                </Text>
              </View>
              <Text style={{ color: '#6ee7b7' }} className="text-xs font-medium mt-0.5">
                {displayHijriDate || t.tagline}
              </Text>
            </View>
          </View>

          <View className="flex-row items-center gap-1.5">
            {/* Help / About Button */}
            <TouchableOpacity
              onPress={() => setShowHelp(true)}
              style={{
                backgroundColor: 'rgba(148,163,184,0.12)',
                borderColor: 'rgba(148,163,184,0.28)',
                width: 30,
                height: 30,
                borderRadius: 15,
              }}
              className="border items-center justify-center"
            >
              <Text style={{ color: '#cbd5e1' }} className="text-xs font-bold">
                ?
              </Text>
            </TouchableOpacity>

            {/* Language Toggle Pill */}
            <TouchableOpacity
              onPress={toggleLanguage}
              style={{
                backgroundColor: 'rgba(234,179,8,0.12)',
                borderColor: 'rgba(234,179,8,0.4)',
              }}
              className="px-2.5 py-2 rounded-full border"
            >
              <Text style={{ color: '#fde047' }} className="text-xs font-bold">
                {isAr ? 'EN' : 'عربي'}
              </Text>
            </TouchableOpacity>

            {/* Live Status Pill */}
            <TouchableOpacity
              onPress={toggleEngine}
              style={{
                backgroundColor: engineActive ? 'rgba(16,185,129,0.14)' : 'rgba(148,163,184,0.1)',
                borderColor: engineActive ? 'rgba(16,185,129,0.4)' : 'rgba(148,163,184,0.2)',
              }}
              className="px-3 py-2 rounded-full border flex-row items-center gap-1.5"
            >
              <View
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 4,
                  backgroundColor: engineActive ? '#34d399' : '#64748b',
                }}
              />
              <Text
                style={{ color: engineActive ? '#a7f3d0' : '#94a3b8' }}
                className="text-xs font-semibold"
              >
                {engineActive ? t.live : t.paused}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Special Islamic Day Banner */}
        {specialDay && (
          <View
            style={{
              backgroundColor: '#1f1909',
              borderColor: 'rgba(234,179,8,0.45)',
            }}
            className="rounded-3xl p-4 mb-4 border"
          >
            <Text
              style={{ color: '#fde047', textAlign: isAr ? 'right' : 'left' }}
              className="text-base font-bold"
            >
              ✦ {specialDay.title}
            </Text>
            <Text
              style={{ color: '#fef08a', textAlign: isAr ? 'right' : 'left' }}
              className="text-xs mt-1 opacity-85"
            >
              {specialDay.subtitle}
            </Text>
          </View>
        )}

        {/* Offline Notice */}
        {isOfflineCache && (
          <View className="bg-amber-950/50 border border-amber-700/60 rounded-2xl p-3 mb-4">
            <Text
              style={{ color: '#fcd34d', textAlign: isAr ? 'right' : 'left' }}
              className="text-xs"
            >
              {t.offlineNotice}
            </Text>
          </View>
        )}

        {error && __DEV__ && (
          <View className="bg-red-950/70 border border-red-700 rounded-2xl p-3 mb-4">
            <Text style={{ color: '#fca5a5' }} className="text-xs">{error}</Text>
          </View>
        )}

        {/* Hero Context + Next Prayer Card */}
        <View
          style={{ backgroundColor: '#0b1915', borderColor: '#163028' }}
          className="rounded-3xl p-5 mb-6 border"
        >
          {loading && !context ? (
            <ActivityIndicator color="#34d399" className="py-3" />
          ) : (
            <>
              <View className="flex-row justify-between items-center">
                <View>
                  <Text style={{ color: '#94a3b8' }} className="text-xs uppercase tracking-wider">
                    {t.nextPrayer}
                  </Text>
                  <Text style={{ color: '#ffffff' }} className="text-2xl font-bold mt-0.5">
                    {nextPrayer
                      ? `${PRAYER_LABELS[lang][nextPrayer.name]} · ${nextPrayer.time}`
                      : t.loading}
                  </Text>
                  {nextPrayer && (
                    <Text style={{ color: '#34d399' }} className="text-xs font-semibold mt-0.5">
                      {nextCountdownLabel}
                    </Text>
                  )}
                </View>

                {context && (
                  <TouchableOpacity onPress={toggleUnitPref} className="items-end">
                    <Text style={{ color: '#e2e8f0' }} className="text-lg font-bold">
                      {displayTemp}
                    </Text>
                    <Text style={{ color: '#94a3b8' }} className="text-xs capitalize">
                      {displayWeather}
                      {context.city ? ` · ${context.city}` : ''}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>

              {context && (
                <View className="flex-row flex-wrap gap-2 mt-4 pt-3 border-t border-emerald-950">
                  <View className="bg-black/30 px-3 py-1 rounded-full">
                    <Text style={{ color: '#a7f3d0' }} className="text-[11px]">
                      {context.speedMph > 15
                        ? `${t.traveling} · ${displaySpeed}`
                        : context.speedMph > 3
                        ? `${t.walking} · ${displaySpeed}`
                        : t.stationary}
                    </Text>
                  </View>

                  {context.activeTimeWindow && (
                    <View className="bg-black/30 px-3 py-1 rounded-full">
                      <Text style={{ color: '#d8b4fe' }} className="text-[11px]">
                        {context.activeTimeWindow === 'morning'
                          ? t.morningAdhkar
                          : t.eveningAdhkar}
                      </Text>
                    </View>
                  )}

                  <View className="bg-black/30 px-3 py-1 rounded-full">
                    <Text style={{ color: '#94a3b8' }} className="text-[11px]">
                      {context.enteredMosque ? t.atMasjid : t.masjidOn}
                    </Text>
                  </View>
                </View>
              )}
            </>
          )}
        </View>

        {/* Recommended Now */}
        {triggeredDuas.length > 0 && (
          <View className="mb-3">
            <Text
              style={{ color: '#a7f3d0', textAlign: isAr ? 'right' : 'left' }}
              className="text-xs uppercase tracking-widest font-bold mb-3"
            >
              {t.recommendedNow}
            </Text>
            {triggeredDuas.map((dua) => (
              <DuaCard
                key={dua._id || dua.slug}
                dua={dua}
                highlighted
                lang={lang}
                isFavorite={favorites.includes(dua.slug)}
                onToggleFavorite={toggleFavorite}
              />
            ))}
          </View>
        )}

        {/* Segmented Control Tabs */}
        <View
          style={{ backgroundColor: '#0b1512', borderColor: '#162923' }}
          className="flex-row p-1.5 rounded-2xl border mb-5 mt-1"
        >
          {[
            { id: 'all', label: `${t.tabDuas} (${allDuas.length})` },
            { id: 'prayers', label: t.tabPrayers },
            { id: 'favorites', label: `${t.tabSaved} (${favorites.length})` },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={{ backgroundColor: active ? '#132a22' : 'transparent' }}
                className="flex-1 py-2.5 rounded-xl items-center"
              >
                <Text
                  style={{ color: active ? '#6ee7b7' : '#94a3b8' }}
                  className="text-xs font-bold"
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Tab Content */}
        <View className="pb-6">
          {activeTab === 'all' &&
            allDuas.map((dua) => (
              <DuaCard
                key={dua._id || dua.slug}
                dua={dua}
                lang={lang}
                isFavorite={favorites.includes(dua.slug)}
                onToggleFavorite={toggleFavorite}
              />
            ))}

          {activeTab === 'prayers' && (
            <View
              style={{ backgroundColor: '#0b1512', borderColor: '#162923' }}
              className="rounded-3xl p-5 border"
            >
              {prayerData?.timings ? (
                <>
                  <View className="mb-4">
                    <Text
                      style={{ color: '#6ee7b7', textAlign: isAr ? 'right' : 'left' }}
                      className="text-sm font-bold"
                    >
                      {displayHijriDate}
                    </Text>
                    <Text
                      style={{ color: '#64748b', textAlign: isAr ? 'right' : 'left' }}
                      className="text-xs mt-0.5"
                    >
                      {`${prayerData.gregorianDate} · ${prayerData.methodName}`}
                    </Text>
                  </View>

                  {/* 5 Daily Prayer Notifications Toggle */}
                  <View
                    style={{
                      backgroundColor: 'rgba(16,185,129,0.08)',
                      borderColor: 'rgba(16,185,129,0.25)',
                    }}
                    className="flex-row justify-between items-center p-3.5 rounded-2xl border mb-4"
                  >
                    <View style={{ flex: 1, paddingRight: 10 }}>
                      <Text
                        style={{ color: '#f8fafc', textAlign: isAr ? 'right' : 'left' }}
                        className="text-sm font-semibold"
                      >
                        {t.prayerAlertsTitle}
                      </Text>
                      <Text
                        style={{ color: '#94a3b8', textAlign: isAr ? 'right' : 'left' }}
                        className="text-[11px] mt-0.5"
                      >
                        {t.prayerAlertsSub}
                      </Text>
                    </View>
                    <Switch
                      value={prayerAlertsEnabled}
                      onValueChange={togglePrayerAlerts}
                      trackColor={{ false: '#334155', true: '#059669' }}
                      thumbColor={prayerAlertsEnabled ? '#a7f3d0' : '#94a3b8'}
                    />
                  </View>

                  {PRAYER_ORDER.map((name) => {
                    const isNext = nextPrayer?.name === name;
                    return (
                      <View
                        key={name}
                        style={{
                          backgroundColor: isNext ? '#0f2b22' : 'rgba(255,255,255,0.02)',
                          borderColor: isNext ? 'rgba(16,185,129,0.4)' : 'transparent',
                        }}
                        className="flex-row justify-between items-center py-3.5 px-4 rounded-2xl mb-2 border"
                      >
                        <View className="flex-row items-center gap-2">
                          <Text
                            style={{ color: isNext ? '#6ee7b7' : '#e2e8f0' }}
                            className="text-sm font-semibold"
                          >
                            {PRAYER_LABELS[lang][name]}
                          </Text>
                          {isNext && (
                            <Text style={{ color: '#34d399' }} className="text-[11px] font-medium">
                              · {nextCountdownLabel}
                            </Text>
                          )}
                        </View>
                        <Text
                          style={{ color: isNext ? '#a7f3d0' : '#ffffff' }}
                          className="text-sm font-bold"
                        >
                          {formatTo12Hour(prayerData.timings[name], lang)}
                        </Text>
                      </View>
                    );
                  })}
                </>
              ) : (
                <View>
                  <Text style={{ color: '#94a3b8' }} className="text-sm mb-3">
                    {prayerError || t.loadingPrayers}
                  </Text>
                  <TouchableOpacity
                    onPress={() => refreshLiveContext()}
                    className="bg-emerald-900/50 border border-emerald-500 rounded-xl py-2.5 items-center"
                  >
                    <Text style={{ color: '#6ee7b7' }} className="text-xs font-bold">
                      {t.retryPrayers}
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
                  lang={lang}
                  isFavorite={true}
                  onToggleFavorite={toggleFavorite}
                />
              ))
            ) : (
              <View
                style={{ backgroundColor: '#0b1512', borderColor: '#162923' }}
                className="rounded-3xl p-6 border items-center"
              >
                <Text style={{ color: '#cbd5e1' }} className="text-sm font-medium mb-1">
                  {t.noSavedTitle}
                </Text>
                <Text style={{ color: '#64748b' }} className="text-xs text-center">
                  {t.noSavedSub}
                </Text>
              </View>
            ))}
        </View>

        {/* Dev Simulator tucked at bottom — automatically stripped in production builds */}
        {__DEV__ && (
          <View className="mt-4 pt-4 border-t border-slate-900">
            <Text className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold mb-2">
              Dev Simulator (Stripped in Production Build)
            </Text>
            <View className="flex-row gap-2">
              <TouchableOpacity
                onPress={() => refreshLiveContext({ simulateWeather: 'Rain' })}
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl py-2.5 items-center"
              >
                <Text style={{ color: '#7dd3fc' }} className="text-xs font-semibold">Rain</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => refreshLiveContext({ speedMph: 35 })}
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl py-2.5 items-center"
              >
                <Text style={{ color: '#fcd34d' }} className="text-xs font-semibold">&gt;15 mph</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => refreshLiveContext({ enteredMosque: true })}
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl py-2.5 items-center"
              >
                <Text style={{ color: '#6ee7b7' }} className="text-xs font-semibold">Mosque</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() =>
                  refreshLiveContext({ speedMph: 0, enteredMosque: false, simulateWeather: null })
                }
                className="flex-1 bg-slate-900 border border-slate-800 rounded-xl py-2.5 items-center"
              >
                <Text style={{ color: '#cbd5e1' }} className="text-xs font-semibold">Reset</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </ScrollView>
      <SalamGreeting />
      <HelpModal visible={showHelp} onClose={() => setShowHelp(false)} lang={lang} />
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