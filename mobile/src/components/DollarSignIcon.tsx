import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  type StyleProp,
  View,
  type ViewStyle,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Exact SVG path arc lengths (with round-cap margin) for crisp stroke-draw animation:
// S-curve: 7.5 + pi*3.5 + 5 + pi*3.5 + 8.5 ≈ 43 -> 44; vertical stem: 20 -> 22.
const MAIN_PATH_LENGTH = 44;
const SECONDARY_PATH_LENGTH = 22;

const DOLLAR_MAIN_PATH = 'M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6';
const DOLLAR_STEM_PATH = 'M12 22 L12 2';

export interface DollarSignIconHandle {
  startAnimation: () => void;
  stopAnimation: () => void;
}

export interface DollarSignIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
  animateOnMount?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * Animated Dollar Sign brand mark adapted from Lucide Animated (`@pqoqubbw`, MIT)
 * to native `react-native-svg` + `Animated` for Expo / React Native.
 */
export const DollarSignIcon = forwardRef<
  DollarSignIconHandle,
  DollarSignIconProps
>(
  (
    {
      size = 28,
      color = '#ffffff',
      strokeWidth = 2,
      animateOnMount = true,
      style,
      accessibilityLabel,
    },
    ref
  ) => {
    const mainOffset = useRef(new Animated.Value(0)).current;
    const mainOpacity = useRef(new Animated.Value(1)).current;
    const stemOffset = useRef(new Animated.Value(0)).current;
    const stemOpacity = useRef(new Animated.Value(1)).current;

    const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
    const reducedMotionRef = useRef(false);

    const stopAnimation = useCallback(() => {
      activeAnimRef.current?.stop();
      activeAnimRef.current = null;
      mainOffset.setValue(0);
      mainOpacity.setValue(1);
      stemOffset.setValue(0);
      stemOpacity.setValue(1);
    }, [mainOffset, mainOpacity, stemOffset, stemOpacity]);

    const startAnimation = useCallback(() => {
      if (reducedMotionRef.current) {
        stopAnimation();
        return;
      }

      activeAnimRef.current?.stop();
      mainOffset.setValue(MAIN_PATH_LENGTH);
      mainOpacity.setValue(0);
      stemOffset.setValue(SECONDARY_PATH_LENGTH);
      stemOpacity.setValue(0);

      // `useNativeDriver: false` is required because `strokeDashoffset` is an SVG prop.
      const animation = Animated.parallel([
        Animated.timing(mainOpacity, {
          toValue: 1,
          duration: 100,
          useNativeDriver: false,
        }),
        Animated.timing(mainOffset, {
          toValue: 0,
          duration: 550,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.sequence([
          Animated.delay(260),
          Animated.parallel([
            Animated.timing(stemOpacity, {
              toValue: 1,
              duration: 100,
              useNativeDriver: false,
            }),
            Animated.timing(stemOffset, {
              toValue: 0,
              duration: 360,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: false,
            }),
          ]),
        ]),
      ]);

      activeAnimRef.current = animation;
      animation.start(({ finished }) => {
        if (finished && activeAnimRef.current === animation) {
          activeAnimRef.current = null;
        }
      });
    }, [mainOffset, mainOpacity, stemOffset, stemOpacity, stopAnimation]);

    useImperativeHandle(
      ref,
      () => ({
        startAnimation,
        stopAnimation,
      }),
      [startAnimation, stopAnimation]
    );

    useEffect(() => {
      let mounted = true;
      AccessibilityInfo.isReduceMotionEnabled()
        .then((enabled) => {
          if (!mounted) return;
          reducedMotionRef.current = enabled;
          if (animateOnMount && !enabled) {
            startAnimation();
          }
        })
        .catch(() => {
          if (mounted && animateOnMount) {
            startAnimation();
          }
        });

      return () => {
        mounted = false;
        activeAnimRef.current?.stop();
        activeAnimRef.current = null;
      };
    }, [animateOnMount, startAnimation]);

    return (
      <View
        style={style}
        accessible={Boolean(accessibilityLabel)}
        accessibilityLabel={accessibilityLabel}
      >
        <Svg
          width={size}
          height={size}
          viewBox="0 0 24 24"
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <AnimatedPath
            d={DOLLAR_MAIN_PATH}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={`${MAIN_PATH_LENGTH}`}
            strokeDashoffset={mainOffset}
            opacity={mainOpacity}
          />
          <AnimatedPath
            d={DOLLAR_STEM_PATH}
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={`${SECONDARY_PATH_LENGTH}`}
            strokeDashoffset={stemOffset}
            opacity={stemOpacity}
          />
        </Svg>
      </View>
    );
  }
);

DollarSignIcon.displayName = 'DollarSignIcon';

export default DollarSignIcon;
