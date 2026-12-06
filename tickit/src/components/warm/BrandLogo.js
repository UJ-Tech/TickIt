import { Image } from 'react-native';

const BRAND_LOGO = require('../../../assets/brand-logo.jpeg');

export default function BrandLogo({ size = 40, style, accessibilityLabel = 'Tickit logo' }) {
  return (
    <Image
      source={BRAND_LOGO}
      resizeMode="contain"
      accessible
      accessibilityLabel={accessibilityLabel}
      style={[{ width: size, height: size }, style]}
    />
  );
}
