import Svg, { Circle, Polyline } from 'react-native-svg';
import { StyleSheet, Text, View } from 'react-native';

import { BodyMetric } from '../types';
import { formatDateLabel } from '../utils/date';
import { useAppPalette } from '../theme';

export function TrendChart({ points }: { points: BodyMetric[] }) {
  const palette = useAppPalette();

  if (points.length < 2) {
    return (
      <View style={[styles.emptyChart, { borderColor: palette.border, backgroundColor: palette.surfaceAlt }]}>
        <Text style={{ color: palette.subtext }}>至少记录两次体重后，这里会展示变化趋势。</Text>
      </View>
    );
  }

  const width = 280;
  const height = 120;
  const weights = points.map((item) => item.weight);
  const min = Math.min(...weights);
  const max = Math.max(...weights);
  const range = Math.max(max - min, 1);

  const path = points
    .map((point, index) => {
      const x = (index / (points.length - 1)) * width;
      const y = height - ((point.weight - min) / range) * (height - 24) - 12;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <View style={{ gap: 12 }}>
      <View style={[styles.chartBox, { backgroundColor: palette.surfaceAlt, borderColor: palette.border }]}>
        <Svg height={height} width={width}>
          <Polyline
            fill="none"
            points={path}
            stroke={palette.primary}
            strokeWidth={4}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {points.map((point, index) => {
            const x = (index / (points.length - 1)) * width;
            const y = height - ((point.weight - min) / range) * (height - 24) - 12;
            return <Circle cx={x} cy={y} fill={palette.secondary} key={point.id} r={5} />;
          })}
        </Svg>
      </View>
      <View style={styles.labelsRow}>
        <Text style={{ color: palette.subtext, fontSize: 12 }}>{formatDateLabel(points[0].date)}</Text>
        <Text style={{ color: palette.subtext, fontSize: 12 }}>{formatDateLabel(points[points.length - 1].date)}</Text>
      </View>
      <Text style={{ color: palette.text, fontWeight: '700' }}>
        区间变化：{(points[points.length - 1].weight - points[0].weight).toFixed(1)} kg
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chartBox: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 12,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  emptyChart: {
    borderWidth: 1,
    borderRadius: 20,
    padding: 20,
  },
});
