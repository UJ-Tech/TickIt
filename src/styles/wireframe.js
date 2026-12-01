import { StyleSheet } from 'react-native';

/*
 * WIREFRAME-ONLY TEMPORARY STYLES
 * --------------------------------
 * These styles exist only to prevent content cutoff and show scaffold borders
 * while the app is a blank wireframe. Remove this whole `wireframe` style sheet
 * and all `style={wireframe.*}` usages before production visual design.
 *
 * Not a design system. No final colors, fonts, spacing, or layout are intended.
 * The yellow `+` Quick Add color is temporary wireframe highlighting only.
 */
export const wireframe = StyleSheet.create({
  // Wireframe-only: remove before production.
  screen: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },

  // Wireframe-only: remove before production.
  content: {
    flexGrow: 1,
    width: '100%',
    padding: 16,
    paddingBottom: 112,
  },

  // Wireframe-only: remove before production.
  heading: {
    marginTop: 8,
    marginBottom: 8,
  },

  // Wireframe-only: remove before production.
  slot: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#888888',
    borderRadius: 4,
    padding: 10,
    marginVertical: 6,
    width: '100%',
  },

  // Wireframe-only: remove before production.
  action: {
    borderWidth: 1,
    borderColor: '#333333',
    borderRadius: 4,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginVertical: 6,
    width: '100%',
  },

  // Wireframe-only: remove before production.
  nav: {
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: '#888888',
  },

  // Wireframe-only: remove before production.
  navItem: {
    borderWidth: 1,
    borderColor: '#333333',
    borderRadius: 4,
    padding: 8,
    marginVertical: 4,
  },

  // Wireframe-only: bigger active-looking `+` button; temporary yellow.
  quickAdd: {
    borderWidth: 2,
    borderColor: '#000000',
    backgroundColor: '#FFC107',
    borderRadius: 999,
    paddingVertical: 14,
    paddingHorizontal: 18,
    marginVertical: 8,
    fontWeight: 'bold',
  },

  // Wireframe-only: remove before production.
  quickAddPlus: {
    fontSize: 22,
    fontWeight: 'bold',
  },
});
