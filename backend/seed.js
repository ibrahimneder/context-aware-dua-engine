require('dotenv').config();
const mongoose = require('mongoose');
const Dua = require('./models/Dua');

const initialDuas = [
  {
    slug: 'mosque-entry',
    title: 'Dua When Entering the Mosque',
    arabic: 'بِسْمِ اللَّهِ وَالصَّلَاةُ وَالسَّلَامُ عَلَى رَسُولِ اللَّهِ، اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ',
    transliteration: "Bismillahi was-salatu was-salamu 'ala Rasulillah, Allahumma-ftah li abwaba rahmatik",
    translation: 'In the name of Allah, and peace and blessings be upon the Messenger of Allah. O Allah, open for me the doors of Your mercy.',
    reference: 'Sahih Muslim 713',
    category: 'location',
    priority: 5,
    triggerRule: {
      type: 'geofence',
      placeType: 'mosque',
      geofenceEvent: 'enter',
      radiusMeters: 100,
    },
  },
  {
    slug: 'mosque-exit',
    title: 'Dua When Leaving the Mosque',
    arabic: 'بِسْمِ اللَّهِ وَالصَّلَاةُ وَالسَّلَامُ عَلَى رَسُولِ اللَّهِ، اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ',
    transliteration: "Bismillahi was-salatu was-salamu 'ala Rasulillah, Allahumma inni as'aluka min fadlik",
    translation: 'In the name of Allah, and peace and blessings be upon the Messenger of Allah. O Allah, I ask You from Your favor.',
    reference: 'Sahih Muslim 713',
    category: 'location',
    priority: 5,
    triggerRule: {
      type: 'geofence',
      placeType: 'mosque',
      geofenceEvent: 'exit',
      radiusMeters: 100,
    },
  },
  {
    slug: 'thunder',
    title: 'Dua When Hearing Thunder',
    arabic: 'سُبْحَانَ الَّذِي يُسَبِّحُ الرَّعْدُ بِحَمْدِهِ وَالْمَلَائِكَةُ مِنْ خِيفَتِهِ',
    transliteration: "Subhanalladhi yusabbihur-ra'du bihamdihi wal-mala'ikatu min khifatih",
    translation: 'Glory is to Him whom the thunder glorifies with His praise, and the angels out of fear of Him.',
    reference: 'Muwatta Malik / Sahih al-Adab al-Mufrad 723',
    category: 'weather',
    priority: 4,
    triggerRule: {
      type: 'weather',
      weatherConditions: ['Thunderstorm'],
    },
  },
  {
    slug: 'rain',
    title: 'Dua When It Rains',
    arabic: 'اللَّهُمَّ صَيِّبًا نَافِعًا',
    transliteration: "Allahumma sayyiban nafi'an",
    translation: 'O Allah, (make it) a beneficial downpour.',
    reference: 'Sahih al-Bukhari 1032',
    category: 'weather',
    priority: 3,
    triggerRule: {
      type: 'weather',
      weatherConditions: ['Rain', 'Drizzle', 'Thunderstorm'],
    },
  },
  {
    slug: 'strong-wind',
    title: 'Dua During Strong Wind',
    arabic: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ خَيْرَهَا، وَخَيْرَ مَا فِيهَا، وَخَيْرَ مَا أُرْسِلَتْ بِهِ، وَأَعُوذُ بِكَ مِنْ شَرِّهَا، وَشَرِّ مَا فِيهَا، وَشَرِّ مَا أُرْسِلَتْ بِهِ',
    transliteration: "Allahumma inni as'aluka khayraha wa khayra ma fiha wa khayra ma ursilat bih, wa a'udhu bika min sharriha wa sharri ma fiha wa sharri ma ursilat bih",
    translation: 'O Allah, I ask You for the good of it, the good of what is in it, and the good of what it was sent with; and I seek refuge in You from its evil, the evil of what is in it, and the evil of what it was sent with.',
    reference: 'Sahih Muslim 899',
    category: 'weather',
    priority: 3,
    triggerRule: {
      type: 'weather',
      weatherConditions: ['Squall', 'Tornado'],
      minWindMph: 20,
    },
  },
  {
    slug: 'travel',
    title: 'Dua for Traveling',
    arabic: 'سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ',
    transliteration: 'Subhanalladhi sakh-khara lana hadha wa ma kunna lahu muqrinin, wa inna ila Rabbina lamunqalibun',
    translation: 'Glory to Him who has subjected this to us, and we could never have it (by our efforts). And verily, to Our Lord we indeed are to return.',
    reference: 'Quran 43:13-14 / Sahih Muslim 1342',
    category: 'movement',
    priority: 3,
    triggerRule: {
      type: 'speed',
      minSpeedMph: 15,
    },
  },
  {
    slug: 'leaving-home',
    title: 'Dua When Leaving Home',
    arabic: 'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ',
    transliteration: "Bismillahi, tawakkaltu 'alallah, wa la hawla wa la quwwata illa billah",
    translation: 'In the name of Allah, I place my trust in Allah, and there is no might nor power except with Allah.',
    reference: 'Sunan Abi Dawud 5095 (Sahih)',
    category: 'movement',
    priority: 2,
    triggerRule: {
      type: 'speed',
      minSpeedMph: 3,
    },
  },
  {
    slug: 'sayyidul-istighfar',
    title: 'Sayyidul Istighfar (Master Supplication)',
    arabic: 'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ',
    transliteration: "Allahumma Anta Rabbi la ilaha illa Anta, khalaqtani wa ana 'abduka, wa ana 'ala 'ahdika wa wa'dika mastata'tu, a'udhu bika min sharri ma sana'tu, abu'u laka bini'matika 'alayya, wa abu'u bidhanbi faghfir li fa'innahu la yaghfirudh-dhunuba illa Anta",
    translation: 'O Allah, You are my Lord, none has the right to be worshipped except You. You created me and I am Your servant, and I abide to Your covenant and promise as best I can. I seek refuge in You from the evil of what I have done. I acknowledge Your favor upon me and I acknowledge my sin, so forgive me, for verily none can forgive sins except You.',
    reference: 'Sahih al-Bukhari 6306',
    category: 'time',
    priority: 2,
    triggerRule: {
      type: 'time',
      timeWindow: 'both',
    },
  },
  {
    slug: 'morning-adhkar',
    title: 'Morning Adhkar',
    arabic: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    transliteration: 'Asbahna wa asbahal-mulku lillah, walhamdu lillah, la ilaha illallahu wahdahu la sharika lah',
    translation: 'We have reached the morning and all sovereignty belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone, without partner.',
    reference: 'Sahih Muslim 2723',
    category: 'time',
    priority: 1,
    triggerRule: {
      type: 'time',
      timeWindow: 'morning',
    },
  },
  {
    slug: 'evening-adhkar',
    title: 'Evening Adhkar',
    arabic: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    transliteration: 'Amsayna wa amsal-mulku lillah, walhamdu lillah, la ilaha illallahu wahdahu la sharika lah',
    translation: 'We have reached the evening and all sovereignty belongs to Allah, and all praise is for Allah. None has the right to be worshipped except Allah alone, without partner.',
    reference: 'Sahih Muslim 2723',
    category: 'time',
    priority: 1,
    triggerRule: {
      type: 'time',
      timeWindow: 'evening',
    },
  },
];

async function seedDatabase() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB Atlas...');

    for (const dua of initialDuas) {
      await Dua.findOneAndUpdate({ slug: dua.slug }, dua, {
        upsert: true,
        new: true,
      });
    }

    console.log(`Successfully seeded ${initialDuas.length} Sunni context-aware Duas!`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Error seeding database:', error.message);
    process.exit(1);
  }
}

seedDatabase();