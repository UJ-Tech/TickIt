import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors } from '../../theme/tokens';

/**
 * Small, dependency-free line icons drawn with plain Views/Text.
 * Kept local to the Today/Timeline screens so no icon package is needed.
 */

export function BellIcon({ color = colors.onSurface, size = 18 }) {
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.66,
          height: size * 0.56,
          borderWidth: 1.8,
          borderColor: color,
          borderTopLeftRadius: size * 0.5,
          borderTopRightRadius: size * 0.5,
          borderBottomLeftRadius: 3,
          borderBottomRightRadius: 3,
          borderBottomWidth: 0,
        }}
      />
      <View
        style={{
          width: size * 0.88,
          height: 1.8,
          backgroundColor: color,
          borderRadius: 2,
          marginTop: 1,
        }}
      />
      <View
        style={{
          width: size * 0.18,
          height: size * 0.18,
          borderRadius: size,
          backgroundColor: color,
          marginTop: 1,
        }}
      />
    </View>
  );
}

export function SearchIcon({ color = colors.onSurface, size = 18 }) {
  return (
    <View style={{ width: size, height: size }}>
      <View
        style={{
          position: 'absolute',
          top: 1,
          left: 1,
          width: size * 0.64,
          height: size * 0.64,
          borderRadius: size,
          borderWidth: 1.8,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 1,
          right: 1,
          width: size * 0.36,
          height: 1.8,
          borderRadius: 2,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

export function CalendarIcon({ color = colors.onSurface, size = 18 }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.24,
        borderWidth: 1.7,
        borderColor: color,
      }}
    >
      <View
        style={{
          position: 'absolute',
          top: size * 0.32,
          left: 0,
          right: 0,
          height: 1.5,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.12,
          left: size * 0.22,
          width: 1.5,
          height: size * 0.2,
          borderRadius: 1,
          backgroundColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          top: size * 0.12,
          right: size * 0.22,
          width: 1.5,
          height: size * 0.2,
          borderRadius: 1,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

export function TimelineIcon({ color = colors.onSurface, size = 18 }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        justifyContent: 'space-between',
        paddingVertical: size * 0.16,
      }}
    >
      {[0, 1, 2].map((row) => (
        <View key={row} style={styles.row}>
          <View
            style={{
              width: 3,
              height: 3,
              borderRadius: 2,
              backgroundColor: color,
            }}
          />
          <View
            style={{
              marginLeft: 3,
              height: 1.6,
              borderRadius: 1,
              backgroundColor: color,
              width: row === 1 ? size * 0.42 : size * 0.66,
            }}
          />
        </View>
      ))}
    </View>
  );
}

export function TrayIcon({ color = colors.onSurface, size = 18 }) {
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.92,
          height: size * 0.7,
          borderWidth: 1.7,
          borderColor: color,
          borderRadius: size * 0.2,
          justifyContent: 'flex-end',
          overflow: 'hidden',
        }}
      >
        <View
          style={{
            height: size * 0.22,
            width: '100%',
            backgroundColor: color,
            opacity: 0.85,
          }}
        />
      </View>
    </View>
  );
}

export function BoardsIcon({ color = colors.onSurface, size = 18 }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
        alignContent: 'space-between',
        padding: 1,
      }}
    >
      {[0, 1, 2, 3].map((cell) => (
        <View
          key={cell}
          style={{
            width: size * 0.4,
            height: size * 0.4,
            borderRadius: 3,
            borderWidth: 1.5,
            borderColor: color,
          }}
        />
      ))}
    </View>
  );
}

export function MeIcon({ color = colors.onSurface, size = 18 }) {
  return (
    <View style={[styles.center, { width: size, height: size }]}>
      <View
        style={{
          width: size * 0.34,
          height: size * 0.34,
          borderRadius: size,
          borderWidth: 1.7,
          borderColor: color,
          marginBottom: 1,
        }}
      />
      <View
        style={{
          width: size * 0.7,
          height: size * 0.32,
          borderTopLeftRadius: size,
          borderTopRightRadius: size,
          borderWidth: 1.7,
          borderColor: color,
          borderBottomWidth: 0,
        }}
      />
    </View>
  );
}

/**
 * Circular progress ring.
 *
 * `progress` is the elapsed fraction (0 → empty, 1 → full), so the arc grows
 * with real timer progress instead of the old fixed two-segment decoration.
 */
export function TimerRing({
  size = 34,
  progress = 1,
  trackColor = 'rgba(255,255,255,0.18)',
  progressColor = colors.primaryContainer,
  strokeWidth,
}) {
  const stroke = strokeWidth ?? Math.max(2, Math.round(size * 0.09));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(1, Number(progress) || 0));
  const dashOffset = circumference * (1 - clamped);

  return (
    <Svg width={size} height={size}>
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        stroke={trackColor}
        strokeWidth={stroke}
        fill="none"
      />
      {clamped > 0 ? (
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={progressColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
          fill="none"
        />
      ) : null}
    </Svg>
  );
}

/** Green dot when synced, grey crossed circle when offline/unsynced. */
export function SyncStatusDot({
  synced = true,
  size = 10,
  borderColor = colors.surface,
  borderWidth = 2,
}) {
  if (synced) {
    return (
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: '#22c55e',
          borderWidth,
          borderColor,
        }}
      />
    );
  }

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: colors.surfaceContainerHighest,
        borderWidth,
        borderColor,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          fontSize: size * 0.58,
          lineHeight: size * 0.72,
          fontWeight: '800',
          color: colors.secondary,
        }}
      >
        {'✕'}
      </Text>
    </View>
  );
}

export function ChevronGlyph({
  direction = 'down',
  color = colors.secondary,
  size = 11,
}) {
  return (
    <Text style={{ fontSize: size, color, fontWeight: '800' }}>
      {direction === 'right' ? '›' : '⌄'}
    </Text>
  );
}

export function CheckGlyph({ color = colors.onSurface, size = 13 }) {
  return (
    <Text style={{ fontSize: size, color, fontWeight: '800' }}>{'✓'}</Text>
  );
}

export function ArrowRightGlyph({ color = colors.secondary, size = 15 }) {
  return (
    <Text style={{ fontSize: size, color, fontWeight: '700' }}>{'→'}</Text>
  );
}

export function BoltGlyph({ color = colors.primary, size = 15 }) {
  return (
    <Text style={{ fontSize: size, color, fontWeight: '800' }}>{'ϟ'}</Text>
  );
}

export function VideoGlyph({ color = colors.onTertiary, size = 13 }) {
  return (
    <Text style={{ fontSize: size, color, fontWeight: '800' }}>{'▷'}</Text>
  );
}

export function MoonGlyph({ color = colors.secondary, size = 16 }) {
  return (
    <Text style={{ fontSize: size, color, fontWeight: '700' }}>{'☾'}</Text>
  );
}

export function FlameGlyph({ size = 12 }) {
  return <Text style={{ fontSize: size }}>{'🔥'}</Text>;
}

export function PlayPauseGlyph({
  running,
  color = colors.onPrimaryFixed,
  size = 13,
}) {
  return (
    <Text
      style={{
        fontSize: size,
        lineHeight: size + 2,
        color,
        fontWeight: '800',
      }}
    >
      {running ? '❚❚' : '▶'}
    </Text>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
