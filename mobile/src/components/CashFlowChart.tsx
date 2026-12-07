import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Polyline,
  Stop,
} from 'react-native-svg';
import { ChartNoAxesCombined } from 'lucide-react-native';
import type { MobileCashFlowPoint } from '../utils/workspace';
import { formatRupiah } from '../utils/format';
import type { ThemeTokens } from '../utils/theme';

interface Props {
  points: MobileCashFlowPoint[];
  theme: ThemeTokens;
  height?: number;
}

const VIEW_WIDTH = 320;
const VIEW_HEIGHT = 135;
const PAD_TOP = 10;
const PAD_BOTTOM = 10;

export default function CashFlowChart({
  points,
  theme,
  height = 140,
}: Props) {
  if (!points.length) {
    return (
      <View style={styles.emptyWrap}>
        <ChartNoAxesCombined size={24} color={theme.muted} />
        <Text style={[styles.emptyTitle, { color: theme.ink }]}>
          Belum ada data arus kas
        </Text>
      </View>
    );
  }

  const maxVal = Math.max(
    1,
    ...points.flatMap((p) => [Math.max(0, p.income), Math.max(0, p.expenses)])
  );
  const usableHeight = VIEW_HEIGHT - PAD_TOP - PAD_BOTTOM;

  const getX = (index: number) =>
    points.length === 1 ? VIEW_WIDTH / 2 : (index * VIEW_WIDTH) / (points.length - 1);
  const getY = (val: number) =>
    PAD_TOP + usableHeight - (Math.max(0, val) / maxVal) * usableHeight;

  const incomePts = points.map((p, i) => `${getX(i)},${getY(p.income)}`).join(' ');
  const expensePts = points.map((p, i) => `${getX(i)},${getY(p.expenses)}`).join(' ');

  const areaPath = [
    `M${getX(0)} ${VIEW_HEIGHT}`,
    ...points.map((p, i) => `L${getX(i)} ${getY(p.income)}`),
    `L${getX(points.length - 1)} ${VIEW_HEIGHT} Z`,
  ].join(' ');

  const labelIndices = Array.from(
    new Set(
      Array.from({ length: Math.min(points.length, 5) }, (_, idx) =>
        points.length <= 5
          ? idx
          : Math.round((idx * (points.length - 1)) / 4)
      )
    )
  );

  const gridYs = [PAD_TOP, PAD_TOP + usableHeight / 2, PAD_TOP + usableHeight];

  return (
    <View>
      <View style={styles.chartRow}>
        <View style={styles.yLabels}>
          <Text style={[styles.axisText, { color: theme.muted }]} numberOfLines={1}>
            {formatRupiah(maxVal)}
          </Text>
          <Text style={[styles.axisText, { color: theme.muted }]} numberOfLines={1}>
            {formatRupiah(maxVal / 2)}
          </Text>
          <Text style={[styles.axisText, { color: theme.muted }]} numberOfLines={1}>
            Rp0
          </Text>
        </View>

        <View style={styles.svgContainer}>
          <Svg
            width="100%"
            height={height}
            viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
            preserveAspectRatio="none"
          >
            <Defs>
              <LinearGradient id="gwMobileArea" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor={theme.accent} stopOpacity="0.28" />
                <Stop offset="100%" stopColor={theme.accent} stopOpacity="0" />
              </LinearGradient>
            </Defs>

            {gridYs.map((y) => (
              <Line
                key={y}
                x1="0"
                y1={y}
                x2={VIEW_WIDTH}
                y2={y}
                stroke={theme.muted}
                strokeOpacity="0.22"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
            ))}

            <Path d={areaPath} fill="url(#gwMobileArea)" />

            <Polyline
              points={expensePts}
              fill="none"
              stroke={theme.muted}
              strokeOpacity="0.6"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Polyline
              points={incomePts}
              fill="none"
              stroke={theme.accent}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {points.length === 1 && (
              <>
                <Circle
                  cx={VIEW_WIDTH / 2}
                  cy={getY(points[0].income)}
                  r="4"
                  fill={theme.accent}
                />
                <Circle
                  cx={VIEW_WIDTH / 2}
                  cy={getY(points[0].expenses)}
                  r="4"
                  fill={theme.muted}
                />
              </>
            )}
          </Svg>
        </View>
      </View>

      <View style={styles.xLabels}>
        {labelIndices.map((idx) => (
          <Text key={`${points[idx].label}-${idx}`} style={[styles.axisText, { color: theme.muted }]}>
            {points[idx].label}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  chartRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
  },
  yLabels: {
    width: 66,
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  svgContainer: {
    flex: 1,
  },
  xLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 74,
    marginTop: 6,
  },
  axisText: {
    fontSize: 9,
    fontVariant: ['tabular-nums'],
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '600',
  },
});
