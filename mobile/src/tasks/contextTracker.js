import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { DUA_AR_META, LANG_KEY } from '../i18n/translations';

export const BACKGROUND_LOCATION_TASK = 'DUA_BACKGROUND_LOCATION_TASK';
export const MOSQUE_GEOFENCE_TASK = 'DUA_MOSQUE_GEOFENCE_TASK';

const API_URL = process.env.EXPO_PUBLIC_API_URL;

let lastNotified = {};
let foregroundSubscription = null;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function getSavedLanguage() {
  try {
    const lang = await AsyncStorage.getItem(LANG_KEY);
    return lang === 'ar' ? 'ar' : 'en';
  } catch {
    return 'en';
  }
}

async function sendDuaNotification(dua) {
  const now = Date.now();
  const cooldownMs = 15 * 60 * 1000;

  if (lastNotified[dua.slug] && now - lastNotified[dua.slug] < cooldownMs) {
    return;
  }

  lastNotified[dua.slug] = now;
  const lang = await getSavedLanguage();
  const arMeta = DUA_AR_META[dua.slug];

  const title = lang === 'ar' ? `📿 ${arMeta?.title || dua.title}` : `📿 ${dua.title}`;
  const body = lang === 'ar' ? dua.arabic : `${dua.arabic}\n${dua.transliteration}`;

  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data: { dua },
    },
    trigger: null,
  });
}

export async function evaluateContext({
  lat,
  lon,
  speedMph = 0,
  enteredMosque = false,
  exitedMosque = false,
  simulateWeather = null,
}) {
  if (!API_URL) {
    throw new Error('EXPO_PUBLIC_API_URL is missing in mobile/.env');
  }

  const response = await fetch(`${API_URL}/api/context`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      lat,
      lon,
      speedMph,
      enteredMosque,
      exitedMosque,
      simulateWeather,
    }),
  });

  if (!response.ok) {
    throw new Error(`Backend error: ${response.status}`);
  }

  return response.json();
}

TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const latest = data.locations[0];
  const { latitude, longitude, speed } = latest.coords;
  const speedMph = speed && speed > 0 ? speed * 2.23694 : 0;

  try {
    const result = await evaluateContext({ lat: latitude, lon: longitude, speedMph });
    for (const dua of result.triggeredDuas || []) {
      await sendDuaNotification(dua);
    }
  } catch (err) {
    console.warn('Background context check failed:', err.message);
  }
});

TaskManager.defineTask(MOSQUE_GEOFENCE_TASK, async ({ data: { eventType, region }, error }) => {
  if (error) return;

  const enteredMosque = eventType === Location.GeofencingEventType.Enter;
  const exitedMosque = eventType === Location.GeofencingEventType.Exit;

  if (enteredMosque || exitedMosque) {
    try {
      const result = await evaluateContext({
        lat: region.latitude,
        lon: region.longitude,
        speedMph: 0,
        enteredMosque,
        exitedMosque,
      });

      const targetSlug = enteredMosque ? 'mosque-entry' : 'mosque-exit';
      const dua = result.triggeredDuas?.find((d) => d.slug === targetSlug);
      if (dua) {
        await sendDuaNotification(dua);
      }
    } catch (err) {
      console.warn('Mosque geofence trigger failed:', err.message);
    }
  }
});

export async function startContextEngine() {
  try {
    await Notifications.requestPermissionsAsync();
  } catch (e) {
    console.warn('Notification permission skipped:', e.message);
  }

  const { status: fgStatus } = await Location.requestForegroundPermissionsAsync();
  if (fgStatus !== 'granted') {
    throw new Error('Location permission is required to run the Dua Engine.');
  }

  const currentPos = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  if (!foregroundSubscription) {
    foregroundSubscription = await Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Balanced,
        timeInterval: 30000,
        distanceInterval: 25,
      },
      async (loc) => {
        const speedMph = loc.coords.speed && loc.coords.speed > 0 ? loc.coords.speed * 2.23694 : 0;
        try {
          const result = await evaluateContext({
            lat: loc.coords.latitude,
            lon: loc.coords.longitude,
            speedMph,
          });
          for (const dua of result.triggeredDuas || []) {
            await sendDuaNotification(dua);
          }
        } catch (err) {
          console.warn('Foreground watch check failed:', err.message);
        }
      }
    );
  }

  try {
    const { status: bgStatus } = await Location.requestBackgroundPermissionsAsync();
    if (bgStatus === 'granted') {
      const { latitude, longitude } = currentPos.coords;
      const mosqueRes = await fetch(
        `${API_URL}/api/mosques?lat=${latitude}&lon=${longitude}&radius=5000`
      );
      const { mosques } = await mosqueRes.json();

      if (mosques && mosques.length > 0) {
        const regions = mosques.map((m) => ({ ...m, notifyOnExit: true }));
        await Location.startGeofencingAsync(MOSQUE_GEOFENCE_TASK, regions);
      }

      const isRunning = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
      if (!isRunning) {
        await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
          accuracy: Location.Accuracy.Balanced,
          timeInterval: 60000,
          distanceInterval: 50,
          foregroundService: {
            notificationTitle: 'DhikrWay | طريق الذكر',
            notificationBody: 'Monitoring weather, speed & nearby mosques.',
          },
        });
      }
    }
  } catch (bgErr) {
    console.log('Running in foreground mode (Expo Go):', bgErr.message);
  }

  return currentPos;
}

export async function stopContextEngine() {
  if (foregroundSubscription) {
    foregroundSubscription.remove();
    foregroundSubscription = null;
  }

  try {
    const locRunning = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    if (locRunning) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    }
    const geoRunning = await Location.hasStartedGeofencingAsync(MOSQUE_GEOFENCE_TASK);
    if (geoRunning) {
      await Location.stopGeofencingAsync(MOSQUE_GEOFENCE_TASK);
    }
  } catch {
    // Ignore when background tasks aren't active in Expo Go
  }
}

const DAILY_PRAYERS = [
  { key: 'Fajr', arabic: 'الفجر' },
  { key: 'Dhuhr', arabic: 'الظهر' },
  { key: 'Asr', arabic: 'العصر' },
  { key: 'Maghrib', arabic: 'المغرب' },
  { key: 'Isha', arabic: 'العشاء' },
];

export async function cancelDailyPrayerNotifications() {
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of scheduled) {
      if (item.content?.data?.type === 'prayer-alert') {
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }
  } catch (err) {
    console.warn('Could not cancel prayer notifications:', err.message);
  }
}

export async function scheduleDailyPrayerNotifications(timings, langOverride) {
  if (!timings) return 0;

  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Notification permission is required for Prayer Alerts.');
  }

  await cancelDailyPrayerNotifications();

  const lang = langOverride || (await getSavedLanguage());
  const now = new Date();
  let scheduledCount = 0;

  for (const prayer of DAILY_PRAYERS) {
    const rawTime = timings[prayer.key];
    if (!rawTime) continue;

    const clean = rawTime.split(' ')[0];
    const [hours, minutes] = clean.split(':').map(Number);
    if (isNaN(hours) || isNaN(minutes)) continue;

    const triggerDate = new Date();
    triggerDate.setHours(hours, minutes, 0, 0);

    if (triggerDate <= now) {
      triggerDate.setDate(triggerDate.getDate() + 1);
    }

    const title =
      lang === 'ar'
        ? `🕌 حان وقت صلاة ${prayer.arabic}`
        : `🕌 ${prayer.key} (${prayer.arabic})`;
    const body =
      lang === 'ar'
        ? `حي على الصلاة — دخل الآن وقت صلاة ${prayer.arabic}.`
        : `It is now time for ${prayer.key} prayer.`;

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        data: { type: 'prayer-alert', prayer: prayer.key },
      },
      trigger: {
        type: 'date',
        date: triggerDate,
      },
    });
    scheduledCount += 1;
  }

  return scheduledCount;
}