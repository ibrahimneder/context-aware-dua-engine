require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const mongoose = require('mongoose');
const Dua = require('./models/Dua');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 5000;

const COUNTRY_PRAYER_METHODS = {
  US: 2, // ISNA (North America)
  CA: 2, // ISNA
  DZ: 19, // Algerian Ministry of Religious Affairs
  MA: 21, // Morocco Ministry of Habous
  TN: 18, // Tunisia
  EG: 5, // Egyptian General Authority
  SA: 4, // Umm Al-Qura (Makkah)
  AE: 16, // Dubai / UAE
  QA: 10, // Qatar
  KW: 9, // Kuwait
  TR: 13, // Diyanet (Turkey)
  PK: 1, // University of Islamic Sciences, Karachi
  IN: 1,
  BD: 1,
  MY: 17, // JAKIM
  SG: 11, // MUIS
  ID: 20, // Kemenag
  FR: 12, // UOIF
  RU: 14, // Spiritual Admin of Muslims of Russia
};

function getPrayerMethodByCountry(countryCode) {
  return COUNTRY_PRAYER_METHODS[countryCode] || 3; // 3 = Muslim World League (Global)
}

// Connect to MongoDB Atlas
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log('Backend connected to MongoDB Atlas'))
  .catch((err) => console.error('MongoDB connection error:', err.message));

// Health check
app.get('/', (req, res) => {
  res.json({ status: 'Context-Aware Dua Engine API is running' });
});

// Get all Duas
app.get('/api/duas', async (req, res) => {
  try {
    const duas = await Dua.find().sort({ priority: -1 });
    res.json(duas);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Fetch nearby mosques via OpenStreetMap Overpass API (no API key needed)
app.get('/api/mosques', async (req, res) => {
  const { lat, lon, radius = 5000 } = req.query;
  if (!lat || !lon) {
    return res.status(400).json({ error: 'lat and lon are required' });
  }

  const query = `
    [out:json][timeout:10];
    (
      node["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${lat},${lon});
      way["amenity"="place_of_worship"]["religion"="muslim"](around:${radius},${lat},${lon});
    );
    out center;
  `;

  try {
    const response = await axios.post(
      'https://overpass-api.de/api/interpreter',
      `data=${encodeURIComponent(query)}`,
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 10000 }
    );

    const elements = response.data?.elements || [];
    const mosques = elements
      .map((el) => {
        const latitude = el.lat || el.center?.lat;
        const longitude = el.lon || el.center?.lon;
        if (!latitude || !longitude) return null;
        return {
          identifier: `mosque-${el.id}`,
          name: el.tags?.name || 'Nearby Mosque',
          latitude,
          longitude,
          radius: 100, // 100-meter geofence
          notifyOnEnter: true,
          notifyOnExit: false,
        };
      })
      .filter(Boolean)
      .slice(0, 20); // Expo geofencing limit is 20 regions on iOS

    res.json({ mosques });
  } catch (err) {
    console.warn('Overpass API unavailable, returning empty mosque list:', err.message);
    res.json({ mosques: [] });
  }
});

// Core Context Evaluation Endpoint
app.post('/api/context', async (req, res) => {
  const {
    lat,
    lon,
    speedMph = 0,
    enteredMosque = false,
    exitedMosque = false,
    simulateWeather = null,
  } = req.body;

  if (lat === undefined || lon === undefined) {
    return res.status(400).json({ error: 'lat and lon are required' });
  }

  try {
    const weatherRes = await axios.get('https://api.openweathermap.org/data/2.5/weather', {
      params: {
        lat,
        lon,
        appid: process.env.OPENWEATHER_API_KEY,
        units: 'imperial',
      },
    });

    const weatherData = weatherRes.data;
    const weatherMain = simulateWeather || weatherData.weather?.[0]?.main || 'Clear';
    const weatherDesc = weatherData.weather?.[0]?.description || '';
    const tempF = Math.round(weatherData.main?.temp || 0);
    const windMph = Math.round(weatherData.wind?.speed || 0);
    const sunrise = weatherData.sys?.sunrise;
    const sunset = weatherData.sys?.sunset;
    const country = weatherData.sys?.country || 'US';
    const city = weatherData.name || '';
    const tempC = Math.round(((weatherData.main?.temp || 32) - 32) * (5 / 9));
    const speedKmh = Number((speedMph * 1.60934).toFixed(1));
    const recommendedUnit = country === 'US' ? 'imperial' : 'metric';
    const recommendedPrayerMethod = getPrayerMethodByCountry(country);
    const nowSec = Math.floor(Date.now() / 1000);

    let activeTimeWindow = null;
    if (sunrise && nowSec >= sunrise - 3600 && nowSec <= sunrise + 7200) {
      activeTimeWindow = 'morning';
    } else if (sunset && nowSec >= sunset - 3600 && nowSec <= sunset + 7200) {
      activeTimeWindow = 'evening';
    }

    const allDuas = await Dua.find().sort({ priority: -1 });
    const triggeredDuas = [];

    for (const dua of allDuas) {
      const rule = dua.triggerRule;

      // Trigger 1: Mosque Geofence (Enter or Exit)
      if (rule.type === 'geofence') {
        if (rule.geofenceEvent === 'exit' && exitedMosque) triggeredDuas.push(dua);
        if ((rule.geofenceEvent === 'enter' || !rule.geofenceEvent) && enteredMosque) {
          triggeredDuas.push(dua);
        }
      }

      // Trigger 2: Weather (Rain, Thunder, or High Wind)
      if (rule.type === 'weather') {
        const conditionMatch = rule.weatherConditions.includes(weatherMain);
        const windMatch = rule.minWindMph ? windMph >= rule.minWindMph : false;
        if (conditionMatch || windMatch) {
          triggeredDuas.push(dua);
        }
      }

      // Trigger 3: Movement (Walking > 3 mph or Travel > 15 mph)
      if (rule.type === 'speed' && speedMph > (rule.minSpeedMph || 15)) {
        triggeredDuas.push(dua);
      }

      // Trigger 4: Time (Morning, Evening, or Both)
      if (rule.type === 'time' && activeTimeWindow) {
        if (rule.timeWindow === activeTimeWindow || rule.timeWindow === 'both') {
          triggeredDuas.push(dua);
        }
      }
    }

    res.json({
  context: {
    lat,
    lon,
    city,
    country,
    speedMph: Number(speedMph.toFixed(1)),
    speedKmh,
    weatherMain,
    weatherDesc,
    tempF,
    tempC,
    windMph,
    recommendedUnit,
    recommendedPrayerMethod,
    activeTimeWindow,
    enteredMosque,
    exitedMosque,
    sunrise,
    sunset,
  },
  triggeredDuas,
});
  } catch (err) {
    console.error('Context evaluation error:', err.message);
    res.status(500).json({ error: 'Failed to evaluate context' });
  }
});
// Fetch live Sunni Islamic Prayer Times & Hijri Date via AlAdhan API
// Fetch live Sunni Islamic Prayer Times & Hijri Date via AlAdhan API
app.get('/api/prayer-times', async (req, res) => {
  const { lat, lon, country, method } = req.query;
  const resolvedMethod = method || (country ? getPrayerMethodByCountry(country) : 3);

  if (!lat || !lon) {
    return res.status(400).json({ error: 'lat and lon are required' });
  }

  try {
    const timestamp = Math.floor(Date.now() / 1000);
    const response = await axios.get(`https://api.aladhan.com/v1/timings/${timestamp}`, {
      params: {
        latitude: lat,
        longitude: lon,
        method: resolvedMethod,
      },
      timeout: 10000,
    });

    const data = response.data?.data;
    if (!data) {
      return res.status(502).json({ error: 'Invalid prayer times response' });
    }

    res.json({
      timings: {
        Fajr: data.timings.Fajr,
        Sunrise: data.timings.Sunrise,
        Dhuhr: data.timings.Dhuhr,
        Asr: data.timings.Asr,
        Maghrib: data.timings.Maghrib,
        Isha: data.timings.Isha,
      },
      hijri: {
        day: Number(data.date.hijri.day),
        monthNumber: Number(data.date.hijri.month.number),
        monthEn: data.date.hijri.month.en,
        year: data.date.hijri.year,
      },
      hijriDate: `${data.date.hijri.day} ${data.date.hijri.month.en} ${data.date.hijri.year} AH`,
      gregorianDate: data.date.readable,
      methodName: data.meta?.method?.name || 'Muslim World League',
    });
  } catch (err) {
    console.error('Prayer times error:', err.message);
    res.status(500).json({ error: 'Failed to fetch prayer times' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});