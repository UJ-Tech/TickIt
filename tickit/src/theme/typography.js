// Text styles using Plus Jakarta Sans.
// In React Native, pick the exact font weight name in fontFamily

export const fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semiBold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extraBold: 'PlusJakartaSans_800ExtraBold',
};

export const typography = {
  displayLg: { fontFamily: fonts.extraBold, fontSize: 40, lineHeight: 48 },
  headlineLg: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 34 },
  headlineMd: { fontFamily: fonts.semiBold, fontSize: 22, lineHeight: 30 },
  headlineSm: { fontFamily: fonts.semiBold, fontSize: 18, lineHeight: 26 },
  bodyLg: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  bodyMd: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  bodySm: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  labelLg: { fontFamily: fonts.bold, fontSize: 14, lineHeight: 20 },
  labelMd: { fontFamily: fonts.semiBold, fontSize: 12, lineHeight: 16 },
  labelSm: { fontFamily: fonts.bold, fontSize: 10, lineHeight: 14 },
};