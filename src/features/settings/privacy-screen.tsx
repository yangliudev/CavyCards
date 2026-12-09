import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CloseButton } from '@/components/close-button';
import { Font } from '@/features/fonts/fonts';

import { PRIVACY_POLICY, PRIVACY_UPDATED } from './privacy-policy';

const BROWN = '#4a3128';
const MUTED = '#8a6f5c';

/** The privacy policy, in the app, so it can be read without going online. */
export function PrivacyScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      <CloseButton />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 32 }]}>
        <Text style={styles.title}>Privacy policy</Text>
        <Text style={styles.updated}>Updated {PRIVACY_UPDATED}</Text>
        {PRIVACY_POLICY.map((section) => (
          <View key={section.heading} style={styles.section}>
            <Text style={styles.heading} accessibilityRole="header">
              {section.heading}
            </Text>
            {section.paragraphs.map((paragraph) => (
              <Text key={paragraph} style={styles.paragraph}>
                {paragraph}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#fdf3e7' },
  content: { paddingHorizontal: 20, paddingTop: 12, gap: 14 },
  title: { color: BROWN, fontSize: 28, fontFamily: Font.bold },
  updated: { color: MUTED, fontSize: 13, fontFamily: Font.medium, marginTop: -8 },
  section: { gap: 6 },
  heading: { color: BROWN, fontSize: 17, fontFamily: Font.bold },
  paragraph: { color: BROWN, fontSize: 15, lineHeight: 21, fontFamily: Font.regular },
});
