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
import * as Location from 'expo-location';
import DuaCard from './src/components/DuaCard';
import {
  startContextEngine,
  stopContextEngine,
  evaluateContext,
} from './src/tasks/contextTracker';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

function MainScreen() {
  const [engineActive, setEngineActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [context, setContext] = useState(null);
  const [triggeredDuas, setTriggeredDuas] = useState([]);
  const [allDuas, setAllDuas] = useState([]);

  useEffect(() => {
    console.log('Dua Engine App Mounted! API_URL =', API_URL);
  }, []);

  const fetchAllDuas = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/duas`);
      const data = await res.json();
      setAllDuas(Array.isArray(data) ? data : []);
    } catch (err) {
      console.warn('Could not load Dua library:', err.message);
    }
  }, []);

  const refreshLiveContext = useCallback(async (overrides = {}) => {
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

      const data = await evaluateContext({
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        speedMph,
        enteredMosque: overrides.enteredMosque || false,
      });

      setContext(data.context);
      setTriggeredDuas(data.triggeredDuas || []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    async function init() {
      setLoading(true);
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
  }, [fetchAllDuas, refreshLiveContext]);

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

        {/* Error Banner */}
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

          {loading ? (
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

        {/* Quick Test / Simulate Triggers */}
        <View className="mb-6">
          <Text className="text-xs uppercase tracking-wider text-slate-400 font-semibold mb-2">
            Simulate Triggers (For Testing)
          </Text>
          <View className="flex-row gap-2">
            <TouchableOpacity
              onPress={() => refreshLiveContext({ speedMph: 35 })}
              className="flex-1 bg-slate-800 border border-slate-700 rounded-xl py-2.5 items-center"
            >
              <Text style={{ color: '#fcd34d' }} className="text-xs font-semibold text-amber-300">
                Test &gt;15 mph
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => refreshLiveContext({ enteredMosque: true })}
              className="flex-1 bg-slate-800 border border-slate-700 rounded-xl py-2.5 items-center"
            >
              <Text style={{ color: '#6ee7b7' }} className="text-xs font-semibold text-emerald-300">
                Test Mosque
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => refreshLiveContext({ speedMph: 0, enteredMosque: false })}
              className="flex-1 bg-slate-800 border border-slate-700 rounded-xl py-2.5 items-center"
            >
              <Text style={{ color: '#cbd5e1' }} className="text-xs font-semibold text-slate-300">
                Reset Live
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Active Context-Triggered Duas */}
        <Text style={{ color: '#ffffff' }} className="text-lg font-bold text-white mb-3">
          Active Context Duas
        </Text>
        {triggeredDuas.length > 0 ? (
          triggeredDuas.map((dua) => <DuaCard key={dua._id} dua={dua} highlighted />)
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

        {/* Full Sunni Dua Library */}
        <Text style={{ color: '#ffffff' }} className="text-lg font-bold text-white mb-3 mt-2">
          All Context Duas
        </Text>
        <View className="pb-10">
          {allDuas.map((dua) => (
            <DuaCard key={dua._id} dua={dua} />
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