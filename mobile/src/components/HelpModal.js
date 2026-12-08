import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Linking,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const HELP_COPY = {
  en: {
    header: 'About & Help',
    close: 'Done',
    aboutTitle: 'About DhikrWay | طريق الذكر',
    aboutBody:
      'DhikrWay automatically surfaces authentic Sunni Duas and Adhkar based on your real-world context—arriving at or leaving a Masjid, rain/thunder/wind, traveling above 15 mph, and local sunrise/sunset windows—alongside live daily prayer times.',
    sourcesTitle: 'Authentic Sunni Sources',
    sourcesBody:
      'All supplications are sourced strictly from the Noble Qur’an, Sahih al-Bukhari, Sahih Muslim, Sunan Abi Dawud, and Hisn al-Muslim.',
    troubleTitle: 'Common Fixes & Permissions',
    locTitle: '1. Location or Prayer Times Not Updating',
    locSteps:
      Platform.OS === 'ios'
        ? '• iPhone: Open Settings → Privacy & Security → Location Services → turn ON.\n• Find DhikrWay (or Expo Go) → set to "While Using the App" or "Always".\n• Pull down on the home screen to refresh.'
        : '• Android: Open Settings → Apps → DhikrWay → Permissions → Location.\n• Choose "Allow all the time" for automatic Masjid arrival Duas.\n• Make sure GPS/Location is turned ON in Quick Settings.',
    notifTitle: '2. Prayer or Masjid Alerts Not Appearing',
    notifSteps:
      Platform.OS === 'ios'
        ? '• iPhone: Open Settings → Notifications → DhikrWay → turn ON "Allow Notifications".\n• Make sure Focus / Do Not Disturb isn’t silencing alerts.\n• Open the Prayer Times tab and confirm "Prayer Time Alerts" is toggled ON.'
        : '• Android: Open Settings → Apps → DhikrWay → Notifications → Allow.\n• Set Battery usage to "Unrestricted" so Android does not pause background alerts.',
    speedTitle: '3. Travel Dua Not Triggering in a Car',
    speedSteps:
      '• GPS speed requires a clear sky signal (it stays 0 mph indoors).\n• It triggers automatically once your speed exceeds 15 mph.',
    openSettingsBtn: 'Open Phone Settings',
  },
  ar: {
    header: 'حول التطبيق والمساعدة',
    close: 'إغلاق',
    aboutTitle: 'حول DhikrWay | طريق الذكر',
    aboutBody:
      'يقوم تطبيق طريق الذكر بعرض الأدعية والأذكار النبوية الصحيحة تلقائياً حسب وضعك الحالي: دخول المسجد أو الخروج منه، المطر والرعد والرياح، السفر، وأوقات الصباح والمساء، بالإضافة إلى مواقيت الصلاة.',
    sourcesTitle: 'المصادر المعتمدة',
    sourcesBody:
      'جميع الأدعية مأخوذة من القرآن الكريم، وصحيح البخاري، وصحيح مسلم، وسنن أبي داود، وحصن المسلم.',
    troubleTitle: 'حل المشكلات الشائعة والأذونات',
    locTitle: '١. عدم تحديث الموقع أو مواقيت الصلاة',
    locSteps:
      Platform.OS === 'ios'
        ? '• آيفون: الإعدادات ← الخصوصية والأمن ← خدمات الموقع ← تشغيل.\n• اختر التطبيق واضبط الإذن على "أثناء الاستخدام" أو "دائماً".\n• اسحب الشاشة للأسفل للتحديث.'
        : '• أندرويد: الإعدادات ← التطبيقات ← DhikrWay ← الأذونات ← الموقع.\n• اختر "السماح طوال الوقت" لتفعيل تنبيهات دخول المسجد.\n• تأكد من تشغيل الـ GPS.',
    notifTitle: '٢. عدم وصول تنبيهات الصلاة أو المسجد',
    notifSteps:
      Platform.OS === 'ios'
        ? '• آيفون: الإعدادات ← الإشعارات ← DhikrWay ← تفعيل السماح بالإشعارات.\n• تأكد من أن وضع التركيز / عدم الإزعاج لا يكتم التنبيهات.\n• تأكد من تفعيل "تنبيهات أوقات الصلاة" في تبويب المواقيت.'
        : '• أندرويد: الإعدادات ← التطبيقات ← DhikrWay ← الإشعارات ← تفعيل.\n• اضبط البطارية على "غير مقيد" حتى لا يوقف النظام التنبيهات في الخلفية.',
    speedTitle: '٣. عدم ظهور دعاء السفر في السيارة',
    speedSteps:
      '• قياس سرعة الـ GPS يحتاج إشارة واضحة في الخارج (يبقى 0 داخل المباني).\n• يظهر دعاء السفر تلقائياً عند تجاوز سرعة 15 ميل/ساعة.',
    openSettingsBtn: 'فتح إعدادات الهاتف',
  },
};

export default function HelpModal({ visible, onClose, lang = 'en' }) {
  const isAr = lang === 'ar';
  const copy = HELP_COPY[lang] || HELP_COPY.en;

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: '#050c0a' }}>
        <View className="flex-row justify-between items-center px-5 py-4 border-b border-emerald-950">
          <Text style={{ color: '#f8fafc' }} className="text-lg font-bold">
            {copy.header}
          </Text>
          <TouchableOpacity
            onPress={onClose}
            style={{ backgroundColor: 'rgba(16,185,129,0.16)' }}
            className="px-4 py-1.5 rounded-full"
          >
            <Text style={{ color: '#6ee7b7' }} className="text-xs font-bold">
              {copy.close}
            </Text>
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 40 }}>
          {/* About Card */}
          <View
            style={{ backgroundColor: '#0b1512', borderColor: '#162923' }}
            className="rounded-3xl p-5 mb-4 border"
          >
            <Text
              style={{ color: '#6ee7b7', textAlign: isAr ? 'right' : 'left' }}
              className="text-base font-bold mb-2"
            >
              {copy.aboutTitle}
            </Text>
            <Text
              style={{ color: '#cbd5e1', textAlign: isAr ? 'right' : 'left' }}
              className="text-sm leading-6 mb-4"
            >
              {copy.aboutBody}
            </Text>

            <Text
              style={{ color: '#fde047', textAlign: isAr ? 'right' : 'left' }}
              className="text-xs font-bold uppercase tracking-wider mb-1"
            >
              {copy.sourcesTitle}
            </Text>
            <Text
              style={{ color: '#94a3b8', textAlign: isAr ? 'right' : 'left' }}
              className="text-xs leading-5"
            >
              {copy.sourcesBody}
            </Text>
          </View>

          {/* Troubleshooting Card */}
          <View
            style={{ backgroundColor: '#0b1512', borderColor: '#162923' }}
            className="rounded-3xl p-5 mb-5 border"
          >
            <Text
              style={{ color: '#f8fafc', textAlign: isAr ? 'right' : 'left' }}
              className="text-base font-bold mb-4"
            >
              {copy.troubleTitle}
            </Text>

            <Text
              style={{ color: '#a7f3d0', textAlign: isAr ? 'right' : 'left' }}
              className="text-sm font-semibold mb-1.5"
            >
              {copy.locTitle}
            </Text>
            <Text
              style={{ color: '#94a3b8', textAlign: isAr ? 'right' : 'left' }}
              className="text-xs leading-5 mb-4"
            >
              {copy.locSteps}
            </Text>

            <Text
              style={{ color: '#a7f3d0', textAlign: isAr ? 'right' : 'left' }}
              className="text-sm font-semibold mb-1.5"
            >
              {copy.notifTitle}
            </Text>
            <Text
              style={{ color: '#94a3b8', textAlign: isAr ? 'right' : 'left' }}
              className="text-xs leading-5 mb-4"
            >
              {copy.notifSteps}
            </Text>

            <Text
              style={{ color: '#a7f3d0', textAlign: isAr ? 'right' : 'left' }}
              className="text-sm font-semibold mb-1.5"
            >
              {copy.speedTitle}
            </Text>
            <Text
              style={{ color: '#94a3b8', textAlign: isAr ? 'right' : 'left' }}
              className="text-xs leading-5"
            >
              {copy.speedSteps}
            </Text>
          </View>

          {/* Direct Settings Button */}
          <TouchableOpacity
            onPress={() => Linking.openSettings()}
            style={{
              backgroundColor: 'rgba(16,185,129,0.16)',
              borderColor: 'rgba(16,185,129,0.45)',
            }}
            className="rounded-2xl py-3.5 items-center border"
          >
            <Text style={{ color: '#6ee7b7' }} className="text-sm font-bold">
              {copy.openSettingsBtn}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}