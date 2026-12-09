/*
 * The privacy policy, shown in the app (Settings › Privacy policy). The same
 * text is in docs/privacy-policy.md, for the web page Google Play links to:
 * change both together.
 */

export const PRIVACY_UPDATED = '7 December 2026';

export const PRIVACY_POLICY: readonly { heading: string; paragraphs: readonly string[] }[] = [
  {
    heading: 'The short version',
    paragraphs: [
      'Cavy Cards doesn’t collect personal information. There are no accounts, no ads, no analytics, nothing to buy and no chat.',
    ],
  },
  {
    heading: 'Your game stays on your phone',
    paragraphs: [
      'Your cards, herd, coins, goals and settings are saved only on your phone. We can’t see them.',
      'If your phone backs up its apps to your Google account, Android may include the game’s save in that backup, so it can come back on a new phone. Google looks after that backup under your Google account’s settings.',
    ],
  },
  {
    heading: 'Reminders',
    paragraphs: [
      'If you turn reminders on, the game sets them up on your phone, to tell you when a free pack is ready or your herd has coins to collect. Nothing about them is sent to us or anyone else. You can turn them off in Settings or in your phone’s settings.',
    ],
  },
  {
    heading: 'Game updates',
    paragraphs: [
      'To get updates, such as new cards, the game checks Expo’s update service (expo.dev), which delivers our updates. Each check sends what’s needed to pick the right update: that it’s Android, the game’s version, and a random number the game makes when it’s installed, which lets an update go out to some players at a time. It isn’t linked to you, your phone or any account. Like any internet request, the check also shows your internet address to the service.',
      'This is used only to deliver updates. Expo’s privacy policy is at expo.dev/privacy.',
    ],
  },
  {
    heading: 'Children',
    paragraphs: ['Cavy Cards is made for everyone, children included. We don’t collect personal information from anyone, of any age.'],
  },
  {
    heading: 'Changes and questions',
    paragraphs: [
      'If this policy changes, we’ll update it here and change the date at the top.',
      'Questions? Email us at the address on Cavy Cards’ Google Play page.',
    ],
  },
];
