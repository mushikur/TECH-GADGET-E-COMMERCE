import { Lottie, type LottieProps } from "lottie-react";

interface AnimationPlayerProps extends Omit<LottieProps, "src"> {
  animationData: object;
}

export function AnimationPlayer({ animationData, ...props }: AnimationPlayerProps) {
  return <Lottie src={animationData} {...props} />;
}

