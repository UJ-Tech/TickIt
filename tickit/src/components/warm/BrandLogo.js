import { Image } from 'react-native';

// PNG built from the uncropped artwork with even padding. The old JPEG crop
// sliced the mark's bottom edge and the check badge off the image boundary.
const BRAND_LOGO = require('../../../assets/brand-logo.png');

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
